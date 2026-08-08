import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canManageClients } from "@/lib/auth/permissions";
import { assertClientAccess } from "@/lib/auth/scope";
import { parseJson } from "@/lib/json";

type Ctx = { params: Promise<{ clientId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { clientId } = await ctx.params;
    if (!(await assertClientAccess(user, clientId))) {
      return jsonError(403, "FORBIDDEN", "No access to this client");
    }

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      include: {
        contacts: true,
        jobs: {
          where: { archivedAt: null },
          orderBy: [{ status: "asc" }, { dueDate: "asc" }],
          include: {
            assignee: { select: { id: true, name: true, email: true } },
          },
        },
        documents: {
          where: { archivedAt: null },
          orderBy: { createdAt: "desc" },
          take: 50,
          include: {
            currentVersion: {
              select: {
                id: true,
                originalFilename: true,
                mimeType: true,
                byteSize: true,
                extractedMeta: true,
              },
            },
          },
        },
        _count: { select: { documents: true, jobs: true } },
      },
    });

    if (!client) return jsonError(404, "NOT_FOUND", "Client not found");

    return jsonOk({
      ...client,
      documents: client.documents.map((d) => ({
        ...d,
        currentVersion: d.currentVersion
          ? {
              ...d.currentVersion,
              extractedMeta: parseJson(d.currentVersion.extractedMeta, null),
            }
          : null,
      })),
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const patchSchema = z.object({
  legalName: z.string().min(1).optional(),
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

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    if (!canManageClients(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required");
    }
    const { clientId } = await ctx.params;
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) return jsonError(404, "NOT_FOUND", "Client not found");

    const client = await prisma.client.update({
      where: { id: clientId },
      data: {
        ...parsed.data,
        pan:
          parsed.data.pan !== undefined
            ? parsed.data.pan?.trim() || null
            : undefined,
        gstin:
          parsed.data.gstin !== undefined
            ? parsed.data.gstin?.trim() || null
            : undefined,
      },
    });

    await prisma.activity.create({
      data: {
        type: "CLIENT_UPDATED",
        actorId: user.id,
        clientId,
        metadata: JSON.stringify({ fields: Object.keys(parsed.data) }),
      },
    });

    return jsonOk(client);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
