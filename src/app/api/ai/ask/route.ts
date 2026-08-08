import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertClientAccess, assertJobAccess } from "@/lib/auth/scope";
import {
  anthropicAnswer,
  mockAnswer,
  serializeCitations,
} from "@/lib/ai/mock";

const bodySchema = z.object({
  content: z.string().min(1),
  clientId: z.string().uuid(),
  jobId: z.string().uuid().optional().nullable(),
  conversationId: z.string().uuid().optional().nullable(),
});

/** Convenience: create/reuse conversation + ask in one call (UI-friendly). */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (process.env.AI_ENABLED === "false") {
      return jsonError(503, "AI_DISABLED", "AI is disabled");
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }
    if (!(await assertClientAccess(user, parsed.data.clientId))) {
      return jsonError(403, "FORBIDDEN", "No access to client");
    }
    if (parsed.data.jobId) {
      const access = await assertJobAccess(user, parsed.data.jobId);
      if (!access.ok) return jsonError(403, "FORBIDDEN", "No access to job");
    }

    let conversationId = parsed.data.conversationId ?? null;
    if (conversationId) {
      const existing = await prisma.aiConversation.findUnique({
        where: { id: conversationId },
      });
      if (!existing || existing.userId !== user.id) {
        return jsonError(404, "NOT_FOUND", "Conversation not found");
      }
    } else {
      const created = await prisma.aiConversation.create({
        data: {
          userId: user.id,
          clientId: parsed.data.clientId,
          jobId: parsed.data.jobId ?? null,
          title: parsed.data.content.slice(0, 80),
        },
      });
      conversationId = created.id;
    }

    const userMessage = await prisma.aiMessage.create({
      data: {
        conversationId,
        role: "user",
        content: parsed.data.content,
      },
    });

    const live = await anthropicAnswer({
      question: parsed.data.content,
      clientId: parsed.data.clientId,
      jobId: parsed.data.jobId,
    });
    const answer =
      live ??
      (await mockAnswer({
        question: parsed.data.content,
        clientId: parsed.data.clientId,
        jobId: parsed.data.jobId,
      }));

    const assistantMessage = await prisma.aiMessage.create({
      data: {
        conversationId,
        role: "assistant",
        content: answer.content,
        citations: serializeCitations(answer.citations),
        model: answer.model,
        tokenUsage: JSON.stringify({ input: 0, output: 0 }),
      },
    });

    await prisma.aiConversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    return jsonOk({
      conversationId,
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
