import { z } from "zod";
import { JobPriority } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canAssignJobs } from "@/lib/auth/permissions";
import { assertJobAccess } from "@/lib/auth/scope";

type Ctx = { params: Promise<{ jobId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { jobId } = await ctx.params;
    const access = await assertJobAccess(user, jobId);
    if (!access.ok) {
      return jsonError(
        access.reason === "not_found" ? 404 : 403,
        access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
        access.reason === "not_found" ? "Job not found" : "No access",
      );
    }

    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        client: {
          select: {
            id: true,
            legalName: true,
            tradeName: true,
            pan: true,
            gstin: true,
          },
        },
        assignee: { select: { id: true, name: true, email: true, role: true } },
        createdBy: { select: { id: true, name: true } },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            author: { select: { id: true, name: true, role: true } },
          },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
          include: {
            changedBy: { select: { id: true, name: true } },
          },
        },
        documents: {
          where: { archivedAt: null },
          orderBy: { createdAt: "desc" },
          include: {
            currentVersion: {
              select: {
                id: true,
                originalFilename: true,
                mimeType: true,
                byteSize: true,
              },
            },
          },
        },
      },
    });

    if (!job) return jsonError(404, "NOT_FOUND", "Job not found");
    return jsonOk(job);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  jobType: z.string().min(1).optional(),
  periodLabel: z.string().optional().nullable(),
  priority: z.nativeEnum(JobPriority).optional(),
  dueDate: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  assigneeId: z.string().uuid().optional().nullable(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { jobId } = await ctx.params;
    const access = await assertJobAccess(user, jobId);
    if (!access.ok) {
      return jsonError(
        access.reason === "not_found" ? 404 : 403,
        access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
        access.reason === "not_found" ? "Job not found" : "No access",
      );
    }

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    if (parsed.data.assigneeId !== undefined && !canAssignJobs(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required to assign");
    }

    const existing = await prisma.job.findUnique({ where: { id: jobId } });
    if (!existing) return jsonError(404, "NOT_FOUND", "Job not found");

    const job = await prisma.job.update({
      where: { id: jobId },
      data: {
        title: parsed.data.title,
        jobType: parsed.data.jobType,
        periodLabel: parsed.data.periodLabel,
        priority: parsed.data.priority,
        description: parsed.data.description,
        dueDate:
          parsed.data.dueDate !== undefined
            ? parsed.data.dueDate
              ? new Date(parsed.data.dueDate)
              : null
            : undefined,
        assigneeId: parsed.data.assigneeId,
        ...(parsed.data.assigneeId && existing.status === "DRAFT"
          ? { status: "ASSIGNED" as const }
          : {}),
      },
      include: {
        assignee: { select: { id: true, name: true } },
        client: { select: { id: true, legalName: true } },
      },
    });

    if (
      parsed.data.assigneeId &&
      parsed.data.assigneeId !== existing.assigneeId
    ) {
      await prisma.notification.create({
        data: {
          userId: parsed.data.assigneeId,
          type: "JOB_ASSIGNED",
          title: `Assigned: ${job.title}`,
          body: job.client.legalName,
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
          metadata: JSON.stringify({
            assigneeId: parsed.data.assigneeId,
            previous: existing.assigneeId,
          }),
        },
      });
      if (existing.status === "DRAFT") {
        await prisma.jobStatusHistory.create({
          data: {
            jobId,
            fromStatus: "DRAFT",
            toStatus: "ASSIGNED",
            changedById: user.id,
            note: "Assigned",
          },
        });
      }
    }

    return jsonOk(job);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
