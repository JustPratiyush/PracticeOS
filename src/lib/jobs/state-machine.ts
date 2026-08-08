import { JobStatus } from "@prisma/client";

const TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  DRAFT: [JobStatus.ASSIGNED, JobStatus.CANCELLED],
  ASSIGNED: [JobStatus.IN_PROGRESS, JobStatus.CANCELLED],
  IN_PROGRESS: [
    JobStatus.WAITING_ON_CLIENT,
    JobStatus.IN_REVIEW,
    JobStatus.CANCELLED,
  ],
  WAITING_ON_CLIENT: [JobStatus.IN_PROGRESS, JobStatus.CANCELLED],
  IN_REVIEW: [JobStatus.IN_PROGRESS, JobStatus.COMPLETED, JobStatus.CANCELLED],
  COMPLETED: [JobStatus.DELIVERED],
  DELIVERED: [],
  CANCELLED: [],
};

export function allowedTransitions(from: JobStatus): JobStatus[] {
  return TRANSITIONS[from] ?? [];
}

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return allowedTransitions(from).includes(to);
}

export type TransitionRequirement = {
  ok: boolean;
  error?: string;
  message?: string;
};

/** Validate business rules beyond the graph (assignee required, etc.). */
export function validateTransition(
  from: JobStatus,
  to: JobStatus,
  ctx: { assigneeId: string | null },
): TransitionRequirement {
  if (!canTransition(from, to)) {
    return {
      ok: false,
      error: "JOB_ILLEGAL_TRANSITION",
      message: `Cannot move from ${from} to ${to}`,
    };
  }

  if (to === JobStatus.ASSIGNED && !ctx.assigneeId) {
    return {
      ok: false,
      error: "JOB_ASSIGNEE_REQUIRED",
      message: "Transition to ASSIGNED requires assigneeId",
    };
  }

  if (to === JobStatus.IN_PROGRESS && !ctx.assigneeId) {
    return {
      ok: false,
      error: "JOB_ASSIGNEE_REQUIRED",
      message: "Transition to IN_PROGRESS requires an assignee",
    };
  }

  return { ok: true };
}
