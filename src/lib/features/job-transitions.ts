import type { JobStatus } from "@/components/shared/status-badge";

/** Mirrors server state machine for UI controls (client-safe). */
const TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  DRAFT: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["WAITING_ON_CLIENT", "IN_REVIEW", "CANCELLED"],
  WAITING_ON_CLIENT: ["IN_PROGRESS", "CANCELLED"],
  IN_REVIEW: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  COMPLETED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const LABELS: Record<string, string> = {
  ASSIGNED: "Assign",
  IN_PROGRESS: "Start / resume",
  WAITING_ON_CLIENT: "Need client info",
  IN_REVIEW: "Submit for review",
  COMPLETED: "Approve",
  DELIVERED: "Mark delivered",
  CANCELLED: "Cancel",
};

/** More specific labels by from→to when helpful. */
const EDGE_LABELS: Partial<Record<string, string>> = {
  "IN_REVIEW→IN_PROGRESS": "Request changes",
  "WAITING_ON_CLIENT→IN_PROGRESS": "Info received",
  "ASSIGNED→IN_PROGRESS": "Start work",
  "IN_PROGRESS→IN_REVIEW": "Submit for review",
  "IN_REVIEW→COMPLETED": "Approve",
};

export function nextStatuses(from: JobStatus | string): JobStatus[] {
  return TRANSITIONS[from as JobStatus] ?? [];
}

export function transitionLabel(
  from: JobStatus | string,
  to: JobStatus | string,
): string {
  return (
    EDGE_LABELS[`${from}→${to}`] ??
    LABELS[to] ??
    String(to).replaceAll("_", " ")
  );
}

export const PRIORITY_STYLES: Record<
  string,
  { label: string; className: string }
> = {
  LOW: {
    label: "Low",
    className: "text-[var(--muted)]",
  },
  MEDIUM: {
    label: "Medium",
    className: "text-[var(--info)]",
  },
  HIGH: {
    label: "High",
    className: "text-[var(--warning)]",
  },
  URGENT: {
    label: "Urgent",
    className: "text-[var(--danger)] font-semibold",
  },
};
