"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Briefcase,
  FileText,
  History,
  Sparkles,
} from "lucide-react";
import {
  DocumentStatusBadge,
  FadeIn,
  JobStatusBadge,
  PageHeader,
  type JobStatus,
} from "@/components/shared";
import { AiCopilotPanel } from "@/components/features/ai-copilot-panel";
import { CreateJobDialog } from "@/components/features/create-job-dialog";
import { DocumentUpload } from "@/components/features/document-upload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { apiGet, apiSend, formatDate, isOverdue } from "@/lib/features/api-client";
import { getDemoClientDetail } from "@/lib/features/demo-data";

type Section = "jobs" | "docs" | "timeline" | "ai";

type ClientDetail = ReturnType<typeof getDemoClientDetail> & {
  jobs: Array<{
    id: string;
    title: string;
    status: JobStatus | string;
    jobType: string;
    periodLabel?: string | null;
    dueDate?: string | null;
    priority?: string;
    assignee?: { id: string; name: string } | null;
  }>;
  documents: Array<{
    id: string;
    title: string;
    status: string;
    createdAt: string;
    currentVersion?: {
      originalFilename?: string;
      mimeType?: string;
      byteSize?: number;
    } | null;
  }>;
};

type ActivityItem = {
  id: string;
  type: string;
  createdAt: string;
  actor?: { name: string } | null;
  metadata?: Record<string, unknown>;
};

export default function ClientWorkspacePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [section, setSection] = useState<Section>("jobs");
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [timeline, setTimeline] = useState<ActivityItem[]>([]);
  const [source, setSource] = useState<"api" | "demo">("demo");
  const [loading, setLoading] = useState(true);
  const [archiveMsg, setArchiveMsg] = useState<string | null>(null);
  const [canCreateJobs, setCanCreateJobs] = useState(false);

  useEffect(() => {
    void (async () => {
      const me = await apiGet<{ role: string }>("/api/me");
      if (me.ok) {
        setCanCreateJobs(
          me.data.role === "PARTNER" || me.data.role === "MANAGER",
        );
      }
    })();
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<ClientDetail>(`/api/clients/${id}`);
    if (res.ok) {
      setClient(res.data);
      setSource("api");
      const tl = await apiGet<{ items: ActivityItem[] }>(
        `/api/clients/${id}/timeline`,
      );
      if (tl.ok) setTimeline(tl.data.items);
    } else {
      setClient(getDemoClientDetail(id) as ClientDetail);
      setTimeline([
        {
          id: "a1",
          type: "CLIENT_CREATED",
          createdAt: "2026-07-01T10:00:00.000Z",
          actor: { name: "Priya Sharma" },
          metadata: {},
        },
        {
          id: "a2",
          type: "JOB_CREATED",
          createdAt: "2026-08-01T08:00:00.000Z",
          actor: { name: "Priya Sharma" },
          metadata: { title: "GSTR-3B July 2026" },
        },
      ]);
      setSource("demo");
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function archive() {
    const res = await apiSend(`/api/clients/${id}/archive`, "POST", {});
    setArchiveMsg(
      res.ok ? "Client archived." : res.message || "Archive failed",
    );
    if (res.ok) void load();
  }

  if (loading || !client) {
    return (
      <div className="mx-auto max-w-6xl px-1 py-16 text-sm text-[var(--muted)]">
        Loading client workspace…
      </div>
    );
  }

  const tabs: { id: Section; label: string; icon: typeof Briefcase }[] = [
    { id: "jobs", label: "Jobs", icon: Briefcase },
    { id: "docs", label: "Documents", icon: FileText },
    { id: "timeline", label: "Timeline", icon: History },
    { id: "ai", label: "Ask AI", icon: Sparkles },
  ];

  const activeJobs = client.jobs.filter(
    (j) => !["COMPLETED", "DELIVERED", "CANCELLED"].includes(String(j.status)),
  );
  const doneJobs = client.jobs.filter((j) =>
    ["COMPLETED", "DELIVERED", "CANCELLED"].includes(String(j.status)),
  );

  return (
    <FadeIn className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        eyebrow="Client workspace"
        title={client.legalName}
        description={
          [
            client.entityType,
            client.tradeName,
            client.city,
          ]
            .filter(Boolean)
            .join(" · ") || "One page of truth for this client."
        }
        actions={
          <>
            <CreateJobDialog
              clientId={client.id}
              clientName={client.legalName}
              canCreate={canCreateJobs}
            />
            <Button asChild size="sm" variant="secondary">
              <Link href={`/app/jobs?clientId=${client.id}`}>Related jobs</Link>
            </Button>
            <Button size="sm" variant="outline" onClick={() => void archive()}>
              <Archive className="h-4 w-4" />
              Archive
            </Button>
          </>
        }
      />

      {source === "demo" ? (
        <p className="text-xs text-[var(--warning)]">
          Showing demo fallback — sign in + seed for live workspace data.
        </p>
      ) : null}
      {archiveMsg ? (
        <p className="text-xs text-[var(--muted)]">{archiveMsg}</p>
      ) : null}

      <section className="atmosphere-panel rounded-3xl p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Meta label="PAN" value={client.pan ?? "—"} mono />
          <Meta label="GSTIN" value={client.gstin ?? "—"} mono />
          <Meta
            label="Primary contact"
            value={
              client.contacts?.[0]
                ? `${client.contacts[0].name}${
                    client.contacts[0].roleLabel
                      ? ` · ${client.contacts[0].roleLabel}`
                      : ""
                  }`
                : "—"
            }
          />
          <Meta
            label="Phone / email"
            value={
              [client.primaryPhone, client.primaryEmail]
                .filter(Boolean)
                .join(" · ") || "—"
            }
          />
        </div>
        {client.notes ? (
          <>
            <Separator className="my-5" />
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {client.notes}
            </p>
          </>
        ) : null}
      </section>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={
                active
                  ? "inline-flex items-center gap-2 rounded-xl bg-[var(--teal)] px-3.5 py-2 text-sm font-medium text-white"
                  : "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm text-[var(--muted)] transition-colors hover:bg-black/[0.04] hover:text-[var(--ink)]"
              }
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              {t.label}
            </button>
          );
        })}
      </div>

      {section === "jobs" ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl text-[var(--ink)]">Jobs</h2>
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{client.jobs.length} total</Badge>
              <CreateJobDialog
                clientId={client.id}
                clientName={client.legalName}
                canCreate={canCreateJobs}
              />
            </div>
          </div>
          <JobGroup title="Active" jobs={activeJobs} />
          {doneJobs.length > 0 ? (
            <JobGroup title="Completed / closed" jobs={doneJobs} />
          ) : null}
        </section>
      ) : null}

      {section === "docs" ? (
        <section className="atmosphere-panel space-y-4 rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl text-[var(--ink)]">
                Documents
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Flat list per client — optional job tag. Processing is async.
              </p>
            </div>
            <DocumentUpload clientId={client.id} onUploaded={() => void load()} />
          </div>
          <ul className="divide-y divide-[var(--border)]">
            {client.documents.length === 0 ? (
              <li className="py-8 text-center text-sm text-[var(--muted)]">
                No documents yet.
              </li>
            ) : (
              client.documents.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {d.title}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {formatDate(d.createdAt)}
                      {d.currentVersion?.byteSize
                        ? ` · ${Math.round(d.currentVersion.byteSize / 1024)} KB`
                        : ""}
                    </p>
                  </div>
                  <DocumentStatusBadge
                    status={d.status === "PENDING" ? "UPLOADED" : d.status}
                  />
                </li>
              ))
            )}
          </ul>
        </section>
      ) : null}

      {section === "timeline" ? (
        <section className="atmosphere-panel rounded-3xl p-5">
          <h2 className="font-display text-xl text-[var(--ink)]">Timeline</h2>
          <ol className="mt-5 space-y-4">
            {timeline.length === 0 ? (
              <li className="text-sm text-[var(--muted)]">No activity yet.</li>
            ) : (
              timeline.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--teal)]" />
                  <div>
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {a.type.replaceAll("_", " ")}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {a.actor?.name ?? "System"} · {formatDate(a.createdAt)}
                      {a.metadata &&
                      typeof a.metadata.title === "string"
                        ? ` · ${a.metadata.title}`
                        : ""}
                    </p>
                  </div>
                </li>
              ))
            )}
          </ol>
        </section>
      ) : null}

      {section === "ai" ? (
        <section className="atmosphere-panel rounded-3xl p-5">
          <AiCopilotPanel
            clientId={client.id}
            clientLabel={client.legalName}
          />
        </section>
      ) : null}
    </FadeIn>
  );
}

function Meta({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        {label}
      </p>
      <p
        className={
          mono
            ? "mt-1 font-mono text-sm text-[var(--ink)]"
            : "mt-1 text-sm text-[var(--ink)]"
        }
      >
        {value}
      </p>
    </div>
  );
}

function JobGroup({
  title,
  jobs,
}: {
  title: string;
  jobs: ClientDetail["jobs"];
}) {
  if (jobs.length === 0) {
    return (
      <div className="atmosphere-panel rounded-3xl px-5 py-8 text-center text-sm text-[var(--muted)]">
        No {title.toLowerCase()} jobs.
      </div>
    );
  }
  return (
    <div className="atmosphere-panel overflow-hidden rounded-3xl">
      <div className="border-b border-[var(--border)] px-5 py-3">
        <h3 className="text-sm font-semibold text-[var(--ink)]">{title}</h3>
      </div>
      <ul className="divide-y divide-[var(--border)]">
        {jobs.map((job) => {
          const overdue = isOverdue(job.dueDate, String(job.status));
          return (
            <li key={job.id}>
              <Link
                href={`/app/jobs/${job.id}`}
                className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-white/50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--ink)]">
                    {job.title}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {job.jobType}
                    {job.periodLabel ? ` · ${job.periodLabel}` : ""}
                    {job.assignee ? ` · ${job.assignee.name}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={
                      overdue
                        ? "text-xs font-medium text-[var(--danger)]"
                        : "text-xs text-[var(--muted)]"
                    }
                  >
                    {formatDate(job.dueDate)}
                  </span>
                  <JobStatusBadge status={job.status} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
