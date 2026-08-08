import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertClientAccess } from "@/lib/auth/scope";
import { parseJson } from "@/lib/json";

type Ctx = { params: Promise<{ clientId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { clientId } = await ctx.params;
    if (!(await assertClientAccess(user, clientId))) {
      return jsonError(403, "FORBIDDEN", "No access to this client");
    }

    const items = await prisma.activity.findMany({
      where: { clientId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        actor: { select: { id: true, name: true, role: true } },
      },
    });

    return jsonOk({
      items: items.map((a) => ({
        ...a,
        metadata: parseJson(a.metadata, {}),
      })),
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
