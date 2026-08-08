import { prisma } from "@/lib/db";
import {
  canViewAllClients,
  type SessionUser,
} from "@/lib/auth/permissions";
import { JobStatus } from "@prisma/client";

/** Client IDs an employee can see (via non-cancelled assignment). */
export async function accessibleClientIds(user: SessionUser): Promise<string[] | "all"> {
  if (canViewAllClients(user.role)) return "all";

  const jobs = await prisma.job.findMany({
    where: {
      assigneeId: user.id,
      status: { not: JobStatus.CANCELLED },
      archivedAt: null,
    },
    select: { clientId: true },
    distinct: ["clientId"],
  });

  return jobs.map((j) => j.clientId);
}

export async function assertClientAccess(
  user: SessionUser,
  clientId: string,
): Promise<boolean> {
  const ids = await accessibleClientIds(user);
  if (ids === "all") return true;
  return ids.includes(clientId);
}

export async function assertJobAccess(
  user: SessionUser,
  jobId: string,
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "forbidden" }> {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { id: true, assigneeId: true, clientId: true },
  });
  if (!job) return { ok: false, reason: "not_found" };
  if (canViewAllClients(user.role)) return { ok: true };
  if (job.assigneeId === user.id) return { ok: true };
  return { ok: false, reason: "forbidden" };
}

export function clientWhereForUser(
  user: SessionUser,
  clientIds: string[] | "all",
  extra: Record<string, unknown> = {},
) {
  if (clientIds === "all") return extra;
  return { ...extra, id: { in: clientIds } };
}

export function jobWhereForUser(
  user: SessionUser,
  extra: Record<string, unknown> = {},
) {
  if (canViewAllClients(user.role)) return extra;
  return { ...extra, assigneeId: user.id };
}
