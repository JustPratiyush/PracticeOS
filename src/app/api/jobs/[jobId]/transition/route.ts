import { z } from "zod";
import { JobStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canChangeAnyJobStatus } from "@/lib/auth/permissions";
import { assertJobAccess } from "@/lib/auth/scope";
import {
  allowedTransitions,
  validateTransition,
} from "@/lib/jobs/state-machine";

type Ctx = { params: Promise<{ jobId: string }> };

const bodySchema = z.object({
  toStatus: z.nativeEnum(JobStatus),
  note: z.string().optional().nullable(),
});

export async function POST(req: Request, ctx: Ctx) {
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

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) return jsonError(404, "NOT_FOUND", "Job not found");

    if (
      !canChangeAnyJobStatus(user.role) &&
      job.assigneeId !== user.id
    ) {
      return jsonError(403, "FORBIDDEN", "Can only transition own jobs");
    }

    const check = validateTransition(job.status, parsed.data.toStatus, {
      assigneeId: job.assigneeId,
    });
    if (!check.ok) {
      return jsonError(409, check.error!, check.message!, {
        from: job.status,
        to: parsed.data.toStatus,
        allowed: allowedTransitions(job.status),
      });
    }

    const now = new Date();
    const updated = await prisma.job.update({
      where: { id: jobId },
      data: {
        status: parsed.data.toStatus,
        completedAt:
          parsed.data.toStatus === JobStatus.COMPLETED
            ? now
            : job.completedAt,
        deliveredAt:
          parsed.data.toStatus === JobStatus.DELIVERED
            ? now
            : job.deliveredAt,
        statusHistory: {
          create: {
            fromStatus: job.status,
            toStatus: parsed.data.toStatus,
            changedById: user.id,
            note: parsed.data.note ?? null,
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
        type: "JOB_STATUS_CHANGED",
        actorId: user.id,
        clientId: job.clientId,
        jobId,
        metadata: JSON.stringify({
          from: job.status,
          to: parsed.data.toStatus,
          note: parsed.data.note ?? null,
        }),
      },
    });

    if (parsed.data.toStatus === JobStatus.IN_REVIEW) {
      const managers = await prisma.user.findMany({
        where: {
          role: { in: [Role.MANAGER, Role.PARTNER] },
          isActive: true,
        },
        select: { id: true },
      });
      await prisma.notification.createMany({
        data: managers.map((m) => ({
          userId: m.id,
          type: "JOB_STATUS_CHANGED" as const,
          title: `In review: ${job.title}`,
          body: updated.client.legalName,
          href: `/app/jobs/${jobId}`,
          metadata: JSON.stringify({ jobId, to: "IN_REVIEW" }),
        })),
      });
    } else if (job.assigneeId && job.assigneeId !== user.id) {
      await prisma.notification.create({
        data: {
          userId: job.assigneeId,
          type: "JOB_STATUS_CHANGED",
          title: `Status → ${parsed.data.toStatus}`,
          body: job.title,
          href: `/app/jobs/${jobId}`,
          metadata: JSON.stringify({
            jobId,
            from: job.status,
            to: parsed.data.toStatus,
          }),
        },
      });
    }

    return jsonOk(updated);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
