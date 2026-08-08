import { KnowledgeStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canPublishKnowledge } from "@/lib/auth/permissions";

type Ctx = { params: Promise<{ articleId: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    if (!canPublishKnowledge(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required");
    }
    const { articleId } = await ctx.params;
    const article = await prisma.knowledgeArticle.findUnique({
      where: { id: articleId },
      include: { currentRevision: true },
    });
    if (!article) return jsonError(404, "NOT_FOUND", "Article not found");
    if (
      article.status !== KnowledgeStatus.PENDING_REVIEW &&
      article.status !== KnowledgeStatus.DRAFT
    ) {
      return jsonError(
        409,
        "INVALID_STATUS",
        `Cannot publish from ${article.status}`,
      );
    }

    const updated = await prisma.knowledgeArticle.update({
      where: { id: articleId },
      data: {
        status: KnowledgeStatus.PUBLISHED,
        reviewedById: user.id,
        reviewedAt: new Date(),
        publishedAt: new Date(),
      },
    });

    if (article.currentRevision) {
      await prisma.documentChunk.deleteMany({
        where: { knowledgeRevisionId: article.currentRevision.id },
      });
      await prisma.documentChunk.create({
        data: {
          sourceType: "KNOWLEDGE_REVISION",
          knowledgeRevisionId: article.currentRevision.id,
          chunkIndex: 0,
          content: article.currentRevision.bodyMarkdown.slice(0, 8000),
          embeddingModel: "none",
        },
      });
    }

    await prisma.activity.create({
      data: {
        type: "KNOWLEDGE_PUBLISHED",
        actorId: user.id,
        clientId: article.clientId,
        jobId: article.sourceJobId,
        metadata: JSON.stringify({ articleId, title: article.title }),
      },
    });

    await prisma.notification.create({
      data: {
        userId: article.createdById,
        type: "KNOWLEDGE_REVIEWED",
        title: "Knowledge published",
        body: article.title,
        href: `/app/knowledge/${articleId}`,
        metadata: JSON.stringify({ articleId, status: "PUBLISHED" }),
      },
    });

    return jsonOk(updated);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
