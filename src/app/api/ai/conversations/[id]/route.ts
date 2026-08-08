import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { deserializeCitations } from "@/lib/ai/mock";
import { parseJson } from "@/lib/json";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const conversation = await prisma.aiConversation.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        client: { select: { id: true, legalName: true } },
        job: { select: { id: true, title: true } },
      },
    });
    if (!conversation) return jsonError(404, "NOT_FOUND", "Conversation not found");
    if (conversation.userId !== user.id) {
      return jsonError(403, "FORBIDDEN", "Not your conversation");
    }

    return jsonOk({
      ...conversation,
      messages: conversation.messages.map((m) => ({
        ...m,
        citations: deserializeCitations(m.citations),
        tokenUsage: parseJson(m.tokenUsage, null),
      })),
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
