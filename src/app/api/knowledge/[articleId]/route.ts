import { z } from "zod";
import { KnowledgeStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { isManagerPlus } from "@/lib/auth/permissions";
import { parseJson, toJson } from "@/lib/json";

type Ctx = { params: Promise<{ articleId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { articleId } = await ctx.params;
    const article = await prisma.knowledgeArticle.findUnique({
      where: { id: articleId },
      include: {
        createdBy: { select: { id: true, name: true, role: true } },
        reviewedBy: { select: { id: true, name: true } },
        currentRevision: true,
        revisions: isManagerPlus(user.role)
          ? { orderBy: { revisionNumber: "desc" } }
          : { where: { id: { not: "" } }, orderBy: { revisionNumber: "desc" }, take: 1 },
        client: { select: { id: true, legalName: true } },
        sourceJob: { select: { id: true, title: true } },
      },
    });
    if (!article) return jsonError(404, "NOT_FOUND", "Article not found");

    if (
      article.status !== KnowledgeStatus.PUBLISHED &&
      !isManagerPlus(user.role) &&
      article.createdById !== user.id
    ) {
      return jsonError(403, "FORBIDDEN", "No access to unpublished article");
    }

    return jsonOk({
      ...article,
      tags: parseJson(article.tags, []),
      currentRevision: article.currentRevision
        ? {
            ...article.currentRevision,
            checklist: parseJson(article.currentRevision.checklist, null),
            citations: parseJson(article.currentRevision.citations, null),
          }
        : null,
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  tags: z.array(z.string()).optional(),
  summary: z.string().optional(),
  bodyMarkdown: z.string().optional(),
  checklist: z.unknown().optional(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { articleId } = await ctx.params;
    const article = await prisma.knowledgeArticle.findUnique({
      where: { id: articleId },
      include: { currentRevision: true },
    });
    if (!article) return jsonError(404, "NOT_FOUND", "Article not found");

    if (
      !isManagerPlus(user.role) &&
      article.createdById !== user.id
    ) {
      return jsonError(403, "FORBIDDEN", "Cannot edit this article");
    }
    if (
      article.status === KnowledgeStatus.PUBLISHED &&
      !isManagerPlus(user.role)
    ) {
      return jsonError(403, "FORBIDDEN", "Published articles require Manager+");
    }

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    if (parsed.data.title || parsed.data.tags) {
      await prisma.knowledgeArticle.update({
        where: { id: articleId },
        data: {
          title: parsed.data.title,
          tags: parsed.data.tags ? toJson(parsed.data.tags) : undefined,
        },
      });
    }

    if (
      article.currentRevision &&
      (parsed.data.summary ||
        parsed.data.bodyMarkdown ||
        parsed.data.checklist !== undefined)
    ) {
      const body =
        parsed.data.bodyMarkdown ?? article.currentRevision.bodyMarkdown;
      await prisma.knowledgeRevision.update({
        where: { id: article.currentRevision.id },
        data: {
          summary: parsed.data.summary,
          bodyMarkdown: parsed.data.bodyMarkdown,
          checklist:
            parsed.data.checklist !== undefined
              ? toJson(parsed.data.checklist)
              : undefined,
        },
      });
      await prisma.knowledgeArticle.update({
        where: { id: articleId },
        data: {
          searchText: `${parsed.data.title ?? article.title} ${body}`,
        },
      });
    }

    const fresh = await prisma.knowledgeArticle.findUnique({
      where: { id: articleId },
      include: { currentRevision: true },
    });
    return jsonOk({
      ...fresh!,
      tags: parseJson(fresh!.tags, []),
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
