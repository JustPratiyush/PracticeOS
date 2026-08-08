import { z } from "zod";
import { KnowledgeStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getPagination, jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { isManagerPlus } from "@/lib/auth/permissions";
import { parseJson, toJson } from "@/lib/json";
import { draftKnowledgeArticle } from "@/lib/ai/mock";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const { page, pageSize, skip } = getPagination(url.searchParams);
    const status = url.searchParams.get("status") as KnowledgeStatus | null;
    const tag = url.searchParams.get("tag");
    const q = url.searchParams.get("q")?.trim() || "";
    const mine = url.searchParams.get("mine") === "true";

    const where: Prisma.KnowledgeArticleWhereInput = {
      ...(status ? { status } : {}),
      ...(tag ? { tags: { contains: tag } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { searchText: { contains: q } },
            ],
          }
        : {}),
    };

    if (!isManagerPlus(user.role)) {
      if (mine) {
        where.createdById = user.id;
      } else if (!status) {
        where.OR = [
          { status: KnowledgeStatus.PUBLISHED },
          { createdById: user.id },
        ];
      } else if (status !== KnowledgeStatus.PUBLISHED) {
        where.createdById = user.id;
      }
    }

    const [total, items] = await Promise.all([
      prisma.knowledgeArticle.count({ where }),
      prisma.knowledgeArticle.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take: pageSize,
        include: {
          createdBy: { select: { id: true, name: true } },
          currentRevision: {
            select: { id: true, summary: true, revisionNumber: true },
          },
        },
      }),
    ]);

    return jsonOk({
      items: items.map((a) => ({
        ...a,
        tags: parseJson<string[]>(a.tags, []),
      })),
      page,
      pageSize,
      total,
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const createSchema = z.object({
  title: z.string().optional(),
  sourceJobId: z.string().uuid().optional().nullable(),
  clientId: z.string().uuid().optional().nullable(),
  notes: z.string().optional(),
  tags: z.array(z.string()).optional(),
  documentIds: z.array(z.string().uuid()).optional(),
  /** When true, Claude (or mock) structures notes into a knowledge draft. */
  useAiDraft: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    let title =
      parsed.data.title?.trim() ||
      `Knowledge draft — ${new Date().toISOString().slice(0, 10)}`;
    let bodyMarkdown =
      parsed.data.notes?.trim() ||
      "Draft notes. Expand with checklist and citations before submit.";
    let summary = bodyMarkdown.slice(0, 160);
    let tags = parsed.data.tags ?? [];

    if (parsed.data.useAiDraft && parsed.data.notes?.trim()) {
      let jobTitle: string | null = null;
      let clientName: string | null = null;
      if (parsed.data.sourceJobId) {
        const job = await prisma.job.findUnique({
          where: { id: parsed.data.sourceJobId },
          select: { title: true, client: { select: { legalName: true } } },
        });
        jobTitle = job?.title ?? null;
        clientName = job?.client.legalName ?? null;
      } else if (parsed.data.clientId) {
        const client = await prisma.client.findUnique({
          where: { id: parsed.data.clientId },
          select: { legalName: true },
        });
        clientName = client?.legalName ?? null;
      }
      const draft = await draftKnowledgeArticle({
        notes: parsed.data.notes,
        titleHint: parsed.data.title,
        jobTitle,
        clientName,
      });
      title = draft.title;
      bodyMarkdown = draft.bodyMarkdown;
      summary = draft.summary;
      tags = draft.tags.length ? draft.tags : tags;
    }

    const article = await prisma.knowledgeArticle.create({
      data: {
        title,
        status: KnowledgeStatus.DRAFT,
        sourceJobId: parsed.data.sourceJobId ?? null,
        clientId: parsed.data.clientId ?? null,
        tags: toJson(tags),
        createdById: user.id,
        searchText: `${title} ${bodyMarkdown}`,
      },
    });

    const revision = await prisma.knowledgeRevision.create({
      data: {
        articleId: article.id,
        revisionNumber: 1,
        summary,
        bodyMarkdown,
        createdById: user.id,
      },
    });

    const updated = await prisma.knowledgeArticle.update({
      where: { id: article.id },
      data: { currentRevisionId: revision.id },
      include: {
        currentRevision: true,
        createdBy: { select: { id: true, name: true } },
      },
    });

    await prisma.activity.create({
      data: {
        type: "KNOWLEDGE_PROPOSED",
        actorId: user.id,
        clientId: parsed.data.clientId ?? null,
        jobId: parsed.data.sourceJobId ?? null,
        metadata: JSON.stringify({ articleId: article.id, title }),
      },
    });

    return jsonOk(
      { ...updated, tags: parseJson(updated.tags, []) },
      { status: 201 },
    );
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
