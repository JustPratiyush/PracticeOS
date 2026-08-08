import { z } from "zod";
import { JobPriority, JobStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getPagination, jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAssignJobs, canCreateJobs } from "@/lib/auth/permissions";
import { jobWhereForUser } from "@/lib/auth/scope";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const { page, pageSize, skip } = getPagination(url.searchParams);
    const status = url.searchParams.get("status") as JobStatus | null;
    const assigneeId = url.searchParams.get("assigneeId");
    const clientId = url.searchParams.get("clientId");
    const overdue = url.searchParams.get("overdue") === "true";
    const q = url.searchParams.get("q")?.trim() || "";

    const extra: Prisma.JobWhereInput = {
      archivedAt: null,
      ...(status ? { status } : {}),
      ...(assigneeId ? { assigneeId } : {}),
      ...(clientId ? { clientId } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { jobType: { contains: q } },
              { periodLabel: { contains: q } },
              { client: { legalName: { contains: q } } },
            ],
          }
        : {}),
      ...(overdue
        ? {
            dueDate: { lt: new Date() },
            status: {
              notIn: [
                JobStatus.COMPLETED,
                JobStatus.DELIVERED,
                JobStatus.CANCELLED,
              ],
            },
          }
        : {}),
    };

    const where = jobWhereForUser(user, extra) as Prisma.JobWhereInput;

    const [total, items] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        orderBy: [{ dueDate: "asc" }, { updatedAt: "desc" }],
        skip,
        take: pageSize,
        include: {
          client: {
            select: { id: true, legalName: true, pan: true },
          },
          assignee: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return jsonOk({ items, page, pageSize, total });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const createSchema = z.object({
  clientId: z.string().uuid(),
  title: z.string().min(1),
  jobType: z.string().min(1),
  periodLabel: z.string().optional().nullable(),
  priority: z.nativeEnum(JobPriority).optional(),
  dueDate: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  assigneeId: z.string().uuid().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!canCreateJobs(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required to create jobs");
    }
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    if (parsed.data.assigneeId && !canAssignJobs(user.role)) {
      return jsonError(403, "FORBIDDEN", "Cannot assign jobs");
    }

    const client = await prisma.client.findUnique({
      where: { id: parsed.data.clientId },
    });
    if (!client || client.archivedAt) {
      return jsonError(404, "NOT_FOUND", "Client not found");
    }

    const assigneeId = parsed.data.assigneeId || null;
    const status = assigneeId ? JobStatus.ASSIGNED : JobStatus.DRAFT;

    const job = await prisma.job.create({
      data: {
        clientId: parsed.data.clientId,
        title: parsed.data.title,
        jobType: parsed.data.jobType,
        periodLabel: parsed.data.periodLabel ?? null,
        priority: parsed.data.priority ?? JobPriority.MEDIUM,
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
        description: parsed.data.description ?? null,
        assigneeId,
        createdById: user.id,
        status,
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: status,
            changedById: user.id,
            note: "Created",
          },
        },
      },
      include: {
        client: { select: { id: true, legalName: true } },
        assignee: { select: { id: true, name: true } },
      },
    });

    await prisma.activity.create({
      data: {
        type: "JOB_CREATED",
        actorId: user.id,
        clientId: job.clientId,
        jobId: job.id,
        metadata: JSON.stringify({ title: job.title, status }),
      },
    });

    if (assigneeId) {
      await prisma.notification.create({
        data: {
          userId: assigneeId,
          type: "JOB_ASSIGNED",
          title: `Assigned: ${job.title}`,
          body: client.legalName,
          href: `/app/jobs/${job.id}`,
          metadata: JSON.stringify({ jobId: job.id }),
        },
      });
      await prisma.activity.create({
        data: {
          type: "JOB_ASSIGNED",
          actorId: user.id,
          clientId: job.clientId,
          jobId: job.id,
          metadata: JSON.stringify({ assigneeId }),
        },
      });
    }

    return jsonOk(job, { status: 201 });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
