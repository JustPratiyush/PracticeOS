import { KnowledgeStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { isManagerPlus } from "@/lib/auth/permissions";

type Ctx = { params: Promise<{ articleId: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { articleId } = await ctx.params;
    const article = await prisma.knowledgeArticle.findUnique({
      where: { id: articleId },
    });
    if (!article) return jsonError(404, "NOT_FOUND", "Article not found");
    if (
      !isManagerPlus(user.role) &&
      article.createdById !== user.id
    ) {
      return jsonError(403, "FORBIDDEN", "Not allowed");
    }
    if (article.status !== KnowledgeStatus.DRAFT && article.status !== KnowledgeStatus.REJECTED) {
      return jsonError(
        409,
        "INVALID_STATUS",
        `Cannot submit from ${article.status}`,
      );
    }

    const updated = await prisma.knowledgeArticle.update({
      where: { id: articleId },
      data: { status: KnowledgeStatus.PENDING_REVIEW },
    });

    const managers = await prisma.user.findMany({
      where: { role: { in: [Role.MANAGER, Role.PARTNER] }, isActive: true },
      select: { id: true },
    });
    await prisma.notification.createMany({
      data: managers.map((m) => ({
        userId: m.id,
        type: "KNOWLEDGE_REVIEW_REQUESTED" as const,
        title: "Knowledge review requested",
        body: article.title,
        href: `/app/knowledge/${articleId}`,
        metadata: JSON.stringify({ articleId }),
      })),
    });

    return jsonOk(updated);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
