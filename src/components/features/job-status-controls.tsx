"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobStatus } from "@/components/shared/status-badge";
import { apiSend } from "@/lib/features/api-client";
import {
  nextStatuses,
  transitionLabel,
} from "@/lib/features/job-transitions";

export function JobStatusControls({
  jobId,
  status,
  onChanged,
}: {
  jobId: string;
  status: JobStatus | string;
  onChanged?: (next: JobStatus) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const options = nextStatuses(status);

  async function transition(toStatus: JobStatus) {
    setBusy(toStatus);
    setError(null);
    const res = await apiSend<{ status: JobStatus }>(
      `/api/jobs/${jobId}/transition`,
      "POST",
      { toStatus },
    );
    setBusy(null);
    if (!res.ok) {
      setError(res.message || "Transition failed");
      return;
    }
    onChanged?.(res.data.status ?? toStatus);
  }

  if (options.length === 0) {
    return (
      <p className="text-xs text-[var(--muted)]">No further transitions.</p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {options.map((to) => {
          const danger = to === "CANCELLED";
          return (
            <Button
              key={to}
              size="sm"
              variant={danger ? "danger" : to === "COMPLETED" || to === "DELIVERED" ? "default" : "secondary"}
              disabled={!!busy}
              onClick={() => transition(to)}
            >
              {busy === to ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              {transitionLabel(status, to)}
            </Button>
          );
        })}
      </div>
      {error ? (
        <p className="text-xs text-[var(--danger)]">{error}</p>
      ) : null}
    </div>
  );
}
