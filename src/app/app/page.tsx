import Link from "next/link";
import { Briefcase, CalendarClock, Plus } from "lucide-react";
import { JobStatus as PrismaJobStatus } from "@prisma/client";
import { format, isBefore, startOfDay } from "date-fns";
import { EmptyState } from "@/components/shared/empty-state";
import { FadeIn } from "@/components/shared/fade-in";
import { PageHeader } from "@/components/shared/page-header";
import {
  JobStatusBadge,
  type JobStatus,
} from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { isManagerPlus } from "@/lib/auth/permissions";
import { jobWhereForUser } from "@/lib/auth/scope";

const OPEN: PrismaJobStatus[] = [
  PrismaJobStatus.DRAFT,
  PrismaJobStatus.ASSIGNED,
  PrismaJobStatus.IN_PROGRESS,
  PrismaJobStatus.WAITING_ON_CLIENT,
  PrismaJobStatus.IN_REVIEW,
];

export default async function MyWorkPage() {
  const user = await getSessionUser();
  const today = startOfDay(new Date());

  const where = jobWhereForUser(user!, {
    archivedAt: null,
    status: { in: OPEN },
  });

  const jobs = await prisma.job.findMany({
    where,
    orderBy: [{ dueDate: "asc" }, { updatedAt: "desc" }],
    take: 40,
    include: {
      client: { select: { id: true, legalName: true } },
      assignee: { select: { id: true, name: true } },
    },
  });

  // Managers also see unassigned open jobs at the top of attention
  const items = jobs.map((job) => {
    const overdue =
      !!job.dueDate &&
      isBefore(startOfDay(job.dueDate), today) &&
      !(
        [
          PrismaJobStatus.COMPLETED,
          PrismaJobStatus.DELIVERED,
          PrismaJobStatus.CANCELLED,
        ] as PrismaJobStatus[]
      ).includes(job.status);
    return {
      id: job.id,
      title: job.title,
      client: job.client.legalName,
      status: job.status,
      dueLabel: job.dueDate
        ? overdue
          ? `Overdue · ${format(job.dueDate, "d MMM")}`
          : `Due ${format(job.dueDate, "d MMM")}`
        : "No due date",
      overdue,
      assignee: job.assignee?.name ?? "Unassigned",
    };
  });

  const roleHint = user
    ? isManagerPlus(user.role)
      ? "Firm open jobs (Manager view)"
      : "Jobs assigned to you"
    : "";

  return (
    <FadeIn className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Home"
        title="My Work"
        description="Assigned jobs and items that need attention — the binder’s front door."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/app/jobs">All jobs</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/app/clients">
                <Plus className="h-4 w-4" />
                Open clients
              </Link>
            </Button>
          </>
        }
      />

      {items.length === 0 ? (
        <div className="atmosphere-panel rounded-3xl">
          <EmptyState
            icon={Briefcase}
            title="Nothing open right now"
            description="Create a client, book a job, and assign someone — work will show up here."
            action={
              <Button asChild variant="secondary">
                <Link href="/app/clients">Browse clients</Link>
              </Button>
            }
          />
        </div>
      ) : (
        <section className="atmosphere-panel overflow-hidden rounded-3xl">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                Needs attention
              </h2>
              <p className="text-xs text-[var(--muted)]">
                {items.length} open · {roleHint}
              </p>
            </div>
            <CalendarClock className="h-4 w-4 text-[var(--teal)]" />
          </div>

          <ul className="divide-y divide-[var(--border)]">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/app/jobs/${item.id}`}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-white/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-[var(--muted)]">
                      {item.client}
                      <span className="text-[var(--border-strong)]"> · </span>
                      {item.assignee}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={
                        item.overdue
                          ? "text-xs font-medium text-[var(--danger)]"
                          : "text-xs text-[var(--muted)]"
                      }
                    >
                      {item.dueLabel}
                    </span>
                    <JobStatusBadge status={item.status as JobStatus} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </FadeIn>
  );
}
