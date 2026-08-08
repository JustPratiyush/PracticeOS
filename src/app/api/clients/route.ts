import { z } from "zod";
import { JobStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getPagination, jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canManageClients } from "@/lib/auth/permissions";
import { accessibleClientIds, clientWhereForUser } from "@/lib/auth/scope";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() || "";
    const archived = url.searchParams.get("archived") === "true";
    const { page, pageSize, skip } = getPagination(url.searchParams);
    const clientIds = await accessibleClientIds(user);

    const where: Prisma.ClientWhereInput = clientWhereForUser(user, clientIds, {
      archivedAt: archived ? { not: null } : null,
      ...(q
        ? {
            OR: [
              { legalName: { contains: q } },
              { tradeName: { contains: q } },
              { pan: { contains: q } },
              { gstin: { contains: q } },
            ],
          }
        : {}),
    });

    const [total, rows] = await Promise.all([
      prisma.client.count({ where }),
      prisma.client.findMany({
        where,
        orderBy: { legalName: "asc" },
        skip,
        take: pageSize,
        include: {
          jobs: {
            where: {
              archivedAt: null,
              status: {
                notIn: [
                  JobStatus.COMPLETED,
                  JobStatus.DELIVERED,
                  JobStatus.CANCELLED,
                ],
              },
            },
            select: { id: true, dueDate: true },
          },
        },
      }),
    ]);

    return jsonOk({
      items: rows.map((c) => {
        const dueDates = c.jobs
          .map((j) => j.dueDate)
          .filter((d): d is Date => !!d)
          .sort((a, b) => a.getTime() - b.getTime());
        return {
          id: c.id,
          legalName: c.legalName,
          tradeName: c.tradeName,
          pan: c.pan,
          gstin: c.gstin,
          entityType: c.entityType,
          city: c.city,
          activeJobCount: c.jobs.length,
          nextDueDate: dueDates[0]?.toISOString().slice(0, 10) ?? null,
        };
      }),
      page,
      pageSize,
      total,
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const createSchema = z.object({
  legalName: z.string().min(1),
  tradeName: z.string().optional().nullable(),
  pan: z.string().optional().nullable(),
  gstin: z.string().optional().nullable(),
  entityType: z.string().optional().nullable(),
  addressLine1: z.string().optional().nullable(),
  addressLine2: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  pincode: z.string().optional().nullable(),
  primaryEmail: z.string().optional().nullable(),
  primaryPhone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!canManageClients(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required");
    }
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    const data = {
      ...parsed.data,
      pan: parsed.data.pan?.trim() || null,
      gstin: parsed.data.gstin?.trim() || null,
      createdById: user.id,
    };

    const client = await prisma.client.create({ data });
    await prisma.activity.create({
      data: {
        type: "CLIENT_CREATED",
        actorId: user.id,
        clientId: client.id,
        metadata: JSON.stringify({ legalName: client.legalName }),
      },
    });

    return jsonOk(client, { status: 201 });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
