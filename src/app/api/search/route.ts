import { KnowledgeStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { accessibleClientIds, jobWhereForUser } from "@/lib/auth/scope";
import { parseJson } from "@/lib/json";
import { Prisma } from "@prisma/client";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim() || "";
    const limit = Math.min(20, Math.max(1, Number(url.searchParams.get("limit") || "8") || 8));

    if (!q) return jsonError(400, "VALIDATION", "q is required");

    const clientIds = await accessibleClientIds(user);
    const clientFilter =
      clientIds === "all" ? {} : { id: { in: clientIds } };

    const [clients, jobs, documents, knowledge] = await Promise.all([
      prisma.client.findMany({
        where: {
          archivedAt: null,
          ...clientFilter,
          OR: [
            { legalName: { contains: q } },
            { tradeName: { contains: q } },
            { pan: { contains: q } },
            { gstin: { contains: q } },
          ],
        },
        take: limit,
        select: {
          id: true,
          legalName: true,
          pan: true,
          gstin: true,
          tradeName: true,
        },
      }),
      prisma.job.findMany({
        where: jobWhereForUser(user, {
          archivedAt: null,
          OR: [
            { title: { contains: q } },
            { jobType: { contains: q } },
            { periodLabel: { contains: q } },
            { client: { legalName: { contains: q } } },
          ],
        }) as Prisma.JobWhereInput,
        take: limit,
        select: {
          id: true,
          title: true,
          clientId: true,
          status: true,
          jobType: true,
          client: { select: { legalName: true } },
        },
      }),
      prisma.document.findMany({
        where: {
          archivedAt: null,
          ...(clientIds === "all" ? {} : { clientId: { in: clientIds } }),
          OR: [
            { title: { contains: q } },
            { searchText: { contains: q } },
          ],
        },
        take: limit,
        select: {
          id: true,
          title: true,
          clientId: true,
          jobId: true,
          status: true,
        },
      }),
      prisma.knowledgeArticle.findMany({
        where: {
          status: KnowledgeStatus.PUBLISHED,
          OR: [
            { title: { contains: q } },
            { searchText: { contains: q } },
            { tags: { contains: q } },
          ],
        },
        take: limit,
        select: {
          id: true,
          title: true,
          tags: true,
          status: true,
        },
      }),
    ]);

    // Boost exact PAN/GSTIN
    clients.sort((a, b) => {
      const aExact =
        a.pan?.toLowerCase() === q.toLowerCase() ||
        a.gstin?.toLowerCase() === q.toLowerCase()
          ? 1
          : 0;
      const bExact =
        b.pan?.toLowerCase() === q.toLowerCase() ||
        b.gstin?.toLowerCase() === q.toLowerCase()
          ? 1
          : 0;
      return bExact - aExact;
    });

    return jsonOk({
      query: q,
      results: {
        clients,
        jobs: jobs.map((j) => ({
          id: j.id,
          title: j.title,
          clientId: j.clientId,
          status: j.status,
          jobType: j.jobType,
          clientName: j.client.legalName,
        })),
        documents,
        knowledge: knowledge.map((k) => ({
          id: k.id,
          title: k.title,
          tags: parseJson<string[]>(k.tags, []),
          status: k.status,
        })),
      },
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
