import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { canManageClients } from "@/lib/auth/permissions";

type Ctx = { params: Promise<{ clientId: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    if (!canManageClients(user.role)) {
      return jsonError(403, "FORBIDDEN", "Manager+ required");
    }
    const { clientId } = await ctx.params;
    const existing = await prisma.client.findUnique({ where: { id: clientId } });
    if (!existing) return jsonError(404, "NOT_FOUND", "Client not found");

    const client = await prisma.client.update({
      where: { id: clientId },
      data: { archivedAt: existing.archivedAt ? null : new Date() },
    });
    return jsonOk(client);
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
