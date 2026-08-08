import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { isManagerPlus } from "@/lib/auth/permissions";

/** List active users for assignment dropdowns. Manager+ sees all; employees see self only. */
export async function GET() {
  try {
    const user = await requireUser();

    const items = await prisma.user.findMany({
      where: isManagerPlus(user.role) ? { isActive: true } : { id: user.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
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
