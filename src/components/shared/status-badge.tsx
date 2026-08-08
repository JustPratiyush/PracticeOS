import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type JobStatus =
  | "DRAFT"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "WAITING_ON_CLIENT"
  | "IN_REVIEW"
  | "COMPLETED"
  | "DELIVERED"
  | "CANCELLED";

export type DocumentStatus =
  | "UPLOADED"
  | "PROCESSING"
  | "READY"
  | "FAILED"
  | "ARCHIVED";

const JOB_STATUS_META: Record<
  JobStatus,
  { label: string; variant: "secondary" | "info" | "default" | "warning" | "success" | "danger" }
> = {
  DRAFT: { label: "Draft", variant: "secondary" },
  ASSIGNED: { label: "Assigned", variant: "info" },
  IN_PROGRESS: { label: "In progress", variant: "default" },
  WAITING_ON_CLIENT: { label: "Waiting on client", variant: "warning" },
  IN_REVIEW: { label: "In review", variant: "info" },
  COMPLETED: { label: "Completed", variant: "success" },
  DELIVERED: { label: "Delivered", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
};

const DOCUMENT_STATUS_META: Record<
  DocumentStatus,
  { label: string; variant: "secondary" | "info" | "warning" | "success" | "danger" }
> = {
  UPLOADED: { label: "Uploaded", variant: "secondary" },
  PROCESSING: { label: "Processing", variant: "info" },
  READY: { label: "Ready", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
  ARCHIVED: { label: "Archived", variant: "warning" },
};

export function JobStatusBadge({
  status,
  className,
}: {
  status: JobStatus | string;
  className?: string;
}) {
  const meta = JOB_STATUS_META[status as JobStatus] ?? {
    label: status.replaceAll("_", " ").toLowerCase(),
    variant: "secondary" as const,
  };
  return (
    <Badge variant={meta.variant} className={cn("normal-case tracking-normal", className)}>
      {meta.label}
    </Badge>
  );
}

export function DocumentStatusBadge({
  status,
  className,
}: {
  status: DocumentStatus | string;
  className?: string;
}) {
  const meta = DOCUMENT_STATUS_META[status as DocumentStatus] ?? {
    label: status.replaceAll("_", " ").toLowerCase(),
    variant: "secondary" as const,
  };
  return (
    <Badge variant={meta.variant} className={cn("normal-case tracking-normal", className)}>
      {meta.label}
    </Badge>
  );
}
