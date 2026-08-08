import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertClientAccess } from "@/lib/auth/scope";
import { parseJson } from "@/lib/json";

type Ctx = { params: Promise<{ documentId: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { documentId } = await ctx.params;
    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: {
        versions: { orderBy: { versionNumber: "desc" } },
        currentVersion: true,
        uploadedBy: { select: { id: true, name: true } },
        client: { select: { id: true, legalName: true } },
        job: { select: { id: true, title: true } },
      },
    });
    if (!doc) return jsonError(404, "NOT_FOUND", "Document not found");
    if (!(await assertClientAccess(user, doc.clientId))) {
      return jsonError(403, "FORBIDDEN", "No access");
    }

    return jsonOk({
      ...doc,
      currentVersion: doc.currentVersion
        ? {
            ...doc.currentVersion,
            extractedMeta: parseJson(doc.currentVersion.extractedMeta, null),
          }
        : null,
      versions: doc.versions.map((v) => ({
        ...v,
        extractedMeta: parseJson(v.extractedMeta, null),
      })),
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
