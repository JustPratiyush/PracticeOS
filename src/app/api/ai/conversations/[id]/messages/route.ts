import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import {
  anthropicAnswer,
  mockAnswer,
  serializeCitations,
} from "@/lib/ai/mock";

type Ctx = { params: Promise<{ id: string }> };

const bodySchema = z.object({ content: z.string().min(1) });

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    if (process.env.AI_ENABLED === "false") {
      return jsonError(503, "AI_DISABLED", "AI is disabled");
    }

    const { id } = await ctx.params;
    const conversation = await prisma.aiConversation.findUnique({
      where: { id },
    });
    if (!conversation) {
      return jsonError(404, "NOT_FOUND", "Conversation not found");
    }
    if (conversation.userId !== user.id) {
      return jsonError(403, "FORBIDDEN", "Not your conversation");
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "content required", parsed.error.flatten());
    }

    const userMessage = await prisma.aiMessage.create({
      data: {
        conversationId: id,
        role: "user",
        content: parsed.data.content,
      },
    });

    if (
      !conversation.title ||
      conversation.title === "New conversation"
    ) {
      await prisma.aiConversation.update({
        where: { id },
        data: {
          title: parsed.data.content.slice(0, 80),
          updatedAt: new Date(),
        },
      });
    } else {
      await prisma.aiConversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      });
    }

    const live = await anthropicAnswer({
      question: parsed.data.content,
      clientId: conversation.clientId,
      jobId: conversation.jobId,
    });
    const answer =
      live ??
      (await mockAnswer({
        question: parsed.data.content,
        clientId: conversation.clientId,
        jobId: conversation.jobId,
      }));

    const assistantMessage = await prisma.aiMessage.create({
      data: {
        conversationId: id,
        role: "assistant",
        content: answer.content,
        citations: serializeCitations(answer.citations),
        model: answer.model,
        tokenUsage: JSON.stringify({ input: 0, output: 0 }),
      },
    });

    return jsonOk({
      userMessage,
      assistantMessage: {
        ...assistantMessage,
        citations: answer.citations,
        tokenUsage: { input: 0, output: 0 },
      },
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
