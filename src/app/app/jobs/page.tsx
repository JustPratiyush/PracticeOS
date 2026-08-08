"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Briefcase, Search } from "lucide-react";
import {
  EmptyState,
  FadeIn,
  JobStatusBadge,
  PageHeader,
  type JobStatus,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet, formatDate, isOverdue } from "@/lib/features/api-client";
import { DEMO_JOBS, type DemoJobListItem } from "@/lib/features/demo-data";
import { PRIORITY_STYLES } from "@/lib/features/job-transitions";

const STATUSES: Array<JobStatus | "ALL"> = [
  "ALL",
  "DRAFT",
  "ASSIGNED",
  "IN_PROGRESS",
  "WAITING_ON_CLIENT",
  "IN_REVIEW",
  "COMPLETED",
  "DELIVERED",
  "CANCELLED",
];

type ListResponse = {
  items: DemoJobListItem[];
  total: number;
};

function JobsPageInner() {
  const searchParams = useSearchParams();
  const clientIdFilter = searchParams.get("clientId");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<JobStatus | "ALL">("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [items, setItems] = useState<DemoJobListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<"api" | "demo">("demo");

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({ page: "1", pageSize: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (status !== "ALL") params.set("status", status);
      if (overdueOnly) params.set("overdue", "true");
      if (clientIdFilter) params.set("clientId", clientIdFilter);
      const res = await apiGet<ListResponse>(`/api/jobs?${params}`);
      if (cancelled) return;
      if (res.ok) {
        setItems(res.data.items);
        setSource("api");
      } else {
        let filtered = [...DEMO_JOBS];
        if (clientIdFilter) {
          filtered = filtered.filter((j) => j.client.id === clientIdFilter);
        }
        if (status !== "ALL") {
          filtered = filtered.filter((j) => j.status === status);
        }
        if (overdueOnly) {
          filtered = filtered.filter((j) => isOverdue(j.dueDate, j.status));
        }
        if (q.trim()) {
          const needle = q.trim().toLowerCase();
          filtered = filtered.filter(
            (j) =>
              j.title.toLowerCase().includes(needle) ||
              j.client.legalName.toLowerCase().includes(needle) ||
              j.jobType.toLowerCase().includes(needle),
          );
        }
        setItems(filtered);
        setSource("demo");
      }
      setLoading(false);
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [q, status, overdueOnly, clientIdFilter]);

  return (
    <FadeIn className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        eyebrow="Jobs"
        title="Job board"
        description="State machine work — assign, progress, review, deliver. No Gantt theatre."
        actions={
          <Button asChild size="sm" variant="outline">
            <Link href="/app/clients">From client workspace</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search jobs or clients…"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as JobStatus | "ALL")}
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 text-sm"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === "ALL" ? "All statuses" : s.replaceAll("_", " ")}
              </option>
            ))}
          </select>
          <label className="flex h-10 items-center gap-2 rounded-lg border border-[var(--border)] bg-white/40 px-3 text-sm text-[var(--muted)]">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => setOverdueOnly(e.target.checked)}
            />
            Overdue
          </label>
        </div>
      </div>

      <p className="text-xs text-[var(--muted)]">
        {source === "demo"
          ? "Demo fallback data — seed + sign-in for live jobs."
          : `${items.length} jobs`}
        {clientIdFilter ? " · filtered to one client" : ""}
      </p>

      <section className="atmosphere-panel overflow-hidden rounded-3xl">
        {loading ? (
          <div className="px-5 py-16 text-center text-sm text-[var(--muted)]">
            Loading jobs…
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No jobs match"
            description="Adjust filters, or create a job from a client workspace."
          />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((job) => {
              const overdue = isOverdue(job.dueDate, job.status);
              const priority = PRIORITY_STYLES[job.priority] ?? PRIORITY_STYLES.MEDIUM!;
              return (
                <li key={job.id}>
                  <Link
                    href={`/app/jobs/${job.id}`}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-white/50 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--ink)]">
                        {job.title}
                      </p>
                      <p className="mt-0.5 truncate text-sm text-[var(--muted)]">
                        {job.client.legalName}
                        {job.periodLabel ? ` · ${job.periodLabel}` : ""}
                        {" · "}
                        <span className={priority.className}>{priority.label}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-3">
                      <span
                        className={
                          overdue
                            ? "text-xs font-medium text-[var(--danger)]"
                            : "text-xs text-[var(--muted)]"
                        }
                      >
                        {overdue ? "Overdue · " : "Due "}
                        {formatDate(job.dueDate)}
                      </span>
                      {job.assignee ? (
                        <span className="text-xs text-[var(--muted)]">
                          {job.assignee.name}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--warning)]">
                          Unassigned
                        </span>
                      )}
                      <JobStatusBadge status={job.status} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </FadeIn>
  );
}

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl py-16 text-sm text-[var(--muted)]">
          Loading jobs…
        </div>
      }
    >
      <JobsPageInner />
    </Suspense>
  );
}
