import { z } from "zod";
import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertJobAccess } from "@/lib/auth/scope";

type Ctx = { params: Promise<{ jobId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { jobId } = await ctx.params;
    const access = await assertJobAccess(user, jobId);
    if (!access.ok) {
      return jsonError(
        access.reason === "not_found" ? 404 : 403,
        access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
        access.reason === "not_found" ? "Job not found" : "No access",
      );
    }

    const items = await prisma.comment.findMany({
      where: { jobId },
      orderBy: { createdAt: "asc" },
      include: {
        author: { select: { id: true, name: true, role: true } },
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

const bodySchema = z.object({ body: z.string().min(1) });

export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { jobId } = await ctx.params;
    const access = await assertJobAccess(user, jobId);
    if (!access.ok) {
      return jsonError(
        access.reason === "not_found" ? 404 : 403,
        access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
        access.reason === "not_found" ? "Job not found" : "No access",
      );
    }

    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return jsonError(400, "VALIDATION", "Invalid body", parsed.error.flatten());
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) return jsonError(404, "NOT_FOUND", "Job not found");

    const comment = await prisma.comment.create({
      data: {
        jobId,
        authorId: user.id,
        body: parsed.data.body,
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
    });

    await prisma.activity.create({
      data: {
        type: "COMMENT_ADDED",
        actorId: user.id,
        clientId: job.clientId,
        jobId,
        metadata: JSON.stringify({ commentId: comment.id }),
      },
    });

    return jsonOk(comment, { status: 201 });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
