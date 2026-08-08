import { prisma } from "@/lib/db";
import { jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertClientAccess } from "@/lib/auth/scope";

type Ctx = { params: Promise<{ documentId: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const user = await requireUser();
    const { documentId } = await ctx.params;
    const url = new URL(req.url);
    const versionId = url.searchParams.get("versionId");

    const doc = await prisma.document.findUnique({
      where: { id: documentId },
      include: { currentVersion: true, versions: true },
    });
    if (!doc) return jsonError(404, "NOT_FOUND", "Document not found");
    if (!(await assertClientAccess(user, doc.clientId))) {
      return jsonError(403, "FORBIDDEN", "No access");
    }

    const version = versionId
      ? doc.versions.find((v) => v.id === versionId)
      : doc.currentVersion;
    if (!version) return jsonError(404, "NOT_FOUND", "Version not found");

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    return jsonOk({
      url: `/${version.storageKey}`,
      expiresAt,
      filename: version.originalFilename,
      mimeType: version.mimeType,
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
