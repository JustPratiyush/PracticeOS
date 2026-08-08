import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";
import { getPagination, jsonError, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { assertClientAccess, assertJobAccess } from "@/lib/auth/scope";
import { processDocumentVersion } from "@/lib/documents/process";
import { parseJson } from "@/lib/json";

const ALLOWED = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
]);

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const clientId = url.searchParams.get("clientId");
    const jobId = url.searchParams.get("jobId");
    const { page, pageSize, skip } = getPagination(url.searchParams);

    if (!clientId && !jobId) {
      return jsonError(400, "VALIDATION", "clientId or jobId required");
    }
    if (clientId && !(await assertClientAccess(user, clientId))) {
      return jsonError(403, "FORBIDDEN", "No access");
    }
    if (jobId) {
      const access = await assertJobAccess(user, jobId);
      if (!access.ok) {
        return jsonError(
          access.reason === "not_found" ? 404 : 403,
          access.reason === "not_found" ? "NOT_FOUND" : "FORBIDDEN",
          "No access",
        );
      }
    }

    const where = {
      archivedAt: null,
      ...(clientId ? { clientId } : {}),
      ...(jobId ? { jobId } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.document.count({ where }),
      prisma.document.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
        include: {
          currentVersion: true,
          uploadedBy: { select: { id: true, name: true } },
        },
      }),
    ]);

    return jsonOk({
      items: items.map((d) => ({
        ...d,
        currentVersion: d.currentVersion
          ? {
              ...d.currentVersion,
              extractedMeta: parseJson(d.currentVersion.extractedMeta, null),
            }
          : null,
      })),
      page,
      pageSize,
      total,
    });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}

/** Multipart upload for prototype (replaces R2 presign). */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const form = await req.formData();
    const file = form.get("file");
    const clientId = String(form.get("clientId") || "");
    const jobIdRaw = form.get("jobId");
    const jobId = jobIdRaw ? String(jobIdRaw) : null;
    const title = String(form.get("title") || "") || undefined;

    if (!clientId || !(file instanceof File)) {
      return jsonError(400, "VALIDATION", "clientId and file required");
    }
    if (!(await assertClientAccess(user, clientId))) {
      return jsonError(403, "FORBIDDEN", "No access to client");
    }
    if (jobId) {
      const access = await assertJobAccess(user, jobId);
      if (!access.ok) return jsonError(403, "FORBIDDEN", "No access to job");
    }

    const mimeType = file.type || "application/octet-stream";
    if (!ALLOWED.has(mimeType) && !file.name.match(/\.(pdf|png|jpe?g|webp|docx?|xlsx?|txt|csv)$/i)) {
      return jsonError(400, "VALIDATION", "MIME type not allowed");
    }
    if (file.size > 50 * 1024 * 1024) {
      return jsonError(400, "VALIDATION", "File exceeds 50MB");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const storageKey = `uploads/${clientId}/${randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const abs = path.join(process.cwd(), "public", storageKey);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, bytes);

    const doc = await prisma.document.create({
      data: {
        clientId,
        jobId,
        title: title || file.name,
        uploadedById: user.id,
        status: "PENDING",
      },
    });

    const version = await prisma.documentVersion.create({
      data: {
        documentId: doc.id,
        versionNumber: 1,
        storageKey,
        mimeType,
        byteSize: bytes.length,
        originalFilename: file.name,
        extractedText: mimeType.startsWith("text/")
          ? bytes.toString("utf8").slice(0, 50000)
          : null,
        createdById: user.id,
      },
    });

    await processDocumentVersion(version.id);

    await prisma.activity.create({
      data: {
        type: "DOCUMENT_UPLOADED",
        actorId: user.id,
        clientId,
        jobId,
        metadata: JSON.stringify({ documentId: doc.id, title: doc.title }),
      },
    });

    const fresh = await prisma.document.findUnique({
      where: { id: doc.id },
      include: { currentVersion: true },
    });

    return jsonOk(fresh, { status: 201 });
  } catch (e) {
    if ((e as { status?: number }).status === 401) {
      return jsonError(401, "UNAUTHORIZED", "Not signed in");
    }
    throw e;
  }
}
