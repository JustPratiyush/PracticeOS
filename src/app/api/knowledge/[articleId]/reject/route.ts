import { z } from "zod";
import { KnowledgeStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canPublishKnowledge } from "@/lib/auth/permissions";

type Ctx = { params: Promise<{ articleId: string }> };

const bodySchema = z.object({ reason: z.string().min(1) });

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    if (!canPublishKnowledge(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required");
    }
    const { articleId } = await ctx.params;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "reason required", parsed.error.flatten());
    }

    const article = await prisma.knowledgeArticle.findUnique({
      where: { id: articleId },
    });
    if (!article) return jsonError(404, "NOT_FOUND", "Article not found");
    if (article.status !== KnowledgeStatus.PENDING_REVIEW) {
      return jsonError(
        409,
        "INVALID_STATUS",
        `Cannot reject from ${article.status}`,
      );
    }

    const updated = await prisma.knowledgeArticle.update({
      where: { id: articleId },
      data: {
        status: KnowledgeStatus.REJECTED,
        reviewedById: user.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.activity.create({
      data: {
        type: "KNOWLEDGE_REJECTED",
        actorId: user.id,
        clientId: article.clientId,
        jobId: article.sourceJobId,
        metadata: JSON.stringify({
          articleId,
          reason: parsed.data.reason,
        }),
      },
    });

    await prisma.notification.create({
      data: {
        userId: article.createdById,
        type: "KNOWLEDGE_REVIEWED",
        title: "Knowledge rejected",
        body: `${article.title}: ${parsed.data.reason}`,
        href: `/app/knowledge/${articleId}`,
        metadata: JSON.stringify({ articleId, status: "REJECTED" }),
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
