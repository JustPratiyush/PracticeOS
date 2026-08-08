"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Building2, Send } from "lucide-react";
import {
  DocumentStatusBadge,
  FadeIn,
  JobStatusBadge,
  PageHeader,
  type JobStatus,
} from "@/components/shared";
import { AiCopilotPanel } from "@/components/features/ai-copilot-panel";
import { DocumentUpload } from "@/components/features/document-upload";
import { JobStatusControls } from "@/components/features/job-status-controls";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { apiGet, apiSend, formatDate, isOverdue } from "@/lib/features/api-client";
import { getDemoJobDetail } from "@/lib/features/demo-data";
import { PRIORITY_STYLES } from "@/lib/features/job-transitions";

type JobDocument = {
  id: string;
  title: string;
  status: string;
};

type JobDetail = Omit<ReturnType<typeof getDemoJobDetail>, "documents"> & {
  status: JobStatus | string;
  clientId?: string;
  documents: JobDocument[];
};

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [job, setJob] = useState<JobDetail | null>(null);
  const [source, setSource] = useState<"api" | "demo">("demo");
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<JobDetail>(`/api/jobs/${id}`);
    if (res.ok) {
      setJob(res.data);
      setSource("api");
    } else {
      setJob(getDemoJobDetail(id) as JobDetail);
      setSource("demo");
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function postComment() {
    const body = comment.trim();
    if (!body) return;
    setPosting(true);
    setCommentError(null);
    const res = await apiSend(`/api/jobs/${id}/comments`, "POST", { body });
    setPosting(false);
    if (!res.ok) {
      setCommentError(res.message || "Could not post comment");
      return;
    }
    setComment("");
    void load();
  }

  if (loading || !job) {
    return (
      <div className="mx-auto max-w-6xl py-16 text-sm text-[var(--muted)]">
        Loading job…
      </div>
    );
  }

  const overdue = isOverdue(job.dueDate, String(job.status));
  const priority = PRIORITY_STYLES[job.priority] ?? PRIORITY_STYLES.MEDIUM!;
  const clientId = job.clientId ?? job.client.id;

  return (
    <FadeIn className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        eyebrow={job.jobType.replaceAll("_", " ")}
        title={job.title}
        description={
          [
            job.periodLabel,
            priority.label + " priority",
            job.assignee ? `Assigned to ${job.assignee.name}` : "Unassigned",
          ]
            .filter(Boolean)
            .join(" · ")
        }
        actions={
          <>
            <JobStatusBadge status={job.status} />
            <Button asChild size="sm" variant="outline">
              <Link href={`/app/clients/${clientId}`}>
                <Building2 className="h-4 w-4" />
                Client workspace
              </Link>
            </Button>
          </>
        }
      />

      {source === "demo" ? (
        <p className="text-xs text-[var(--warning)]">
          Demo fallback — transitions/comments need live API + session.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.35fr_0.9fr]">
        <div className="space-y-6">
          <section className="atmosphere-panel space-y-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Status controls
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Legal transitions only · illegal moves return 409
                </p>
              </div>
              <span
                className={
                  overdue
                    ? "text-xs font-medium text-[var(--danger)]"
                    : "text-xs text-[var(--muted)]"
                }
              >
                Due {formatDate(job.dueDate)}
              </span>
            </div>
            <JobStatusControls
              jobId={job.id}
              status={job.status}
              onChanged={() => void load()}
            />
            <Separator />
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {job.description || "No description."}
            </p>
            <p className="text-sm">
              <Link
                href={`/app/clients/${clientId}`}
                className="font-medium text-[var(--teal)] hover:underline"
              >
                {job.client.legalName}
              </Link>
              {job.client.pan ? (
                <span className="ml-2 font-mono text-xs text-[var(--muted)]">
                  {job.client.pan}
                </span>
              ) : null}
            </p>
          </section>

          <section className="atmosphere-panel space-y-4 rounded-3xl p-5">
            <h2 className="font-display text-xl text-[var(--ink)]">Comments</h2>
            <ul className="space-y-3">
              {job.comments.length === 0 ? (
                <li className="text-sm text-[var(--muted)]">No comments yet.</li>
              ) : (
                job.comments.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-2xl border border-[var(--border)] bg-white/40 px-3.5 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--ink)]">
                        {c.author.name}
                      </p>
                      <p className="text-[11px] text-[var(--muted)]">
                        {formatDate(c.createdAt)}
                      </p>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[var(--foreground)]">
                      {c.body}
                    </p>
                  </li>
                ))
              )}
            </ul>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void postComment();
              }}
            >
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add a comment…"
                className="flex h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
              <Button type="submit" size="icon" disabled={posting || !comment.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
            {commentError ? (
              <p className="text-xs text-[var(--danger)]">{commentError}</p>
            ) : null}
          </section>

          <section className="atmosphere-panel space-y-4 rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl text-[var(--ink)]">
                Linked documents
              </h2>
              <DocumentUpload
                clientId={clientId}
                jobId={job.id}
                onUploaded={() => void load()}
              />
            </div>
            <ul className="divide-y divide-[var(--border)]">
              {(job.documents ?? []).length === 0 ? (
                <li className="py-6 text-sm text-[var(--muted)]">
                  No documents linked to this job.
                </li>
              ) : (
                (job.documents ?? []).map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <span className="truncate text-sm font-medium text-[var(--ink)]">
                      {d.title}
                    </span>
                    <DocumentStatusBadge
                      status={d.status === "PENDING" ? "UPLOADED" : d.status}
                    />
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          <section className="atmosphere-panel rounded-3xl p-5">
            <h2 className="font-display text-xl text-[var(--ink)]">
              Status history
            </h2>
            <ol className="mt-4 space-y-3">
              {job.statusHistory.map((h) => (
                <li key={h.id} className="flex gap-3 text-sm">
                  <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--teal)]" />
                  <div>
                    <p className="font-medium text-[var(--ink)]">
                      {h.fromStatus ? `${h.fromStatus} → ` : ""}
                      {h.toStatus}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {h.changedBy.name} · {formatDate(h.createdAt)}
                      {h.note ? ` · ${h.note}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="atmosphere-panel rounded-3xl p-5">
            <AiCopilotPanel
              clientId={clientId}
              jobId={job.id}
              clientLabel={job.client.legalName}
              compact
            />
          </section>
        </div>
      </div>
    </FadeIn>
  );
}
