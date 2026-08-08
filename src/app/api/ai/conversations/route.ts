import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertClientAccess, assertJobAccess } from "@/lib/auth/scope";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const clientId = url.searchParams.get("clientId");
    const jobId = url.searchParams.get("jobId");

    const items = await prisma.aiConversation.findMany({
      where: {
        userId: user.id,
        ...(clientId ? { clientId } : {}),
        ...(jobId ? { jobId } : {}),
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: {
        _count: { select: { messages: true } },
      },
    });
    return jsonOk({ items });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

const createSchema = z.object({
  clientId: z.string().uuid(),
  jobId: z.string().uuid().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "clientId required", parsed.error.flatten());
    }
    if (!(await assertClientAccess(user, parsed.data.clientId))) {
      return jsonError(403, "FORBIDDEN", "No access to client");
    }
    if (parsed.data.jobId) {
      const access = await assertJobAccess(user, parsed.data.jobId);
      if (!access.ok) return jsonError(403, "FORBIDDEN", "No access to job");
    }

    const conversation = await prisma.aiConversation.create({
      data: {
        userId: user.id,
        clientId: parsed.data.clientId,
        jobId: parsed.data.jobId ?? null,
        title: "New conversation",
      },
    });
    return jsonOk(conversation, { status: 201 });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
