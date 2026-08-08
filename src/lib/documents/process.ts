import { readFile } from "fs/promises";
import path from "path";
import { DocumentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

function chunkText(text: string, size = 1800, overlap = 200): string[] {
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];
  const chunks: string[] = [];
  let i = 0;
  while (i < clean.length) {
    chunks.push(clean.slice(i, i + size));
    i += size - overlap;
  }
  return chunks;
}

async function extractTextFromStorage(opts: {
  storageKey: string;
  mimeType: string;
  originalFilename: string;
  title: string;
  existingText: string | null;
}): Promise<{ text: string; meta: Record<string, unknown> }> {
  if (opts.existingText?.trim()) {
    return {
      text: opts.existingText,
      meta: { documentKind: "other", confidence: 0.8, source: "provided" },
    };
  }

  const abs = path.join(process.cwd(), "public", opts.storageKey);
  const lower = opts.originalFilename.toLowerCase();
  const isText =
    opts.mimeType.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".md");

  if (isText) {
    try {
      const buf = await readFile(abs);
      const text = buf.toString("utf8").slice(0, 200_000);
      return {
        text:
          text.trim() ||
          `Empty text file: ${opts.originalFilename}`,
        meta: {
          documentKind: lower.endsWith(".csv") ? "other" : "other",
          confidence: 0.9,
          source: "utf8",
        },
      };
    } catch {
      /* fall through */
    }
  }

  // PDF / Office: store a searchable stub until a real extractor is added
  return {
    text: [
      `Document: ${opts.title}`,
      `Filename: ${opts.originalFilename}`,
      `Type: ${opts.mimeType}`,
      ``,
      `Prototype note: full PDF/Office text extraction is not enabled yet.`,
      `Upload a .txt or .csv of key extracts for better AI/search, or set ANTHROPIC_API_KEY and paste context in Ask AI.`,
    ].join("\n"),
    meta: {
      documentKind: opts.mimeType.includes("pdf") ? "other" : "other",
      confidence: 0.3,
      source: "stub",
      importantNotes: ["Binary extract pending — text/csv works fully today."],
    },
  };
}

/** Prototype ingest: extract text when possible, chunk, mark READY. */
export async function processDocumentVersion(versionId: string) {
  const version = await prisma.documentVersion.findUnique({
    where: { id: versionId },
    include: { document: true },
  });
  if (!version) return;

  await prisma.document.update({
    where: { id: version.documentId },
    data: { status: DocumentStatus.PROCESSING },
  });

  try {
    const { text, meta } = await extractTextFromStorage({
      storageKey: version.storageKey,
      mimeType: version.mimeType,
      originalFilename: version.originalFilename,
      title: version.document.title,
      existingText: version.extractedText,
    });

    await prisma.documentVersion.update({
      where: { id: versionId },
      data: {
        extractedText: text,
        extractedMeta: JSON.stringify(meta),
        processingError: null,
      },
    });

    await prisma.documentChunk.deleteMany({
      where: { documentVersionId: versionId },
    });

    let parts = chunkText(text);
    if (parts.length === 0) {
      parts = [text.slice(0, 4000) || version.originalFilename];
    }

    await prisma.documentChunk.createMany({
      data: parts.map((content, chunkIndex) => ({
        sourceType: "DOCUMENT_VERSION",
        documentVersionId: versionId,
        clientId: version.document.clientId,
        jobId: version.document.jobId,
        chunkIndex,
        content: content.slice(0, 8000),
        tokenCount: Math.ceil(content.length / 4),
        embeddingModel: "none",
        metadata: JSON.stringify({ page: chunkIndex + 1 }),
      })),
    });

    await prisma.document.update({
      where: { id: version.documentId },
      data: {
        status: DocumentStatus.READY,
        searchText: `${version.document.title} ${text}`.slice(0, 8000),
        currentVersionId: versionId,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Processing failed";
    await prisma.documentVersion.update({
      where: { id: versionId },
      data: { processingError: message },
    });
    await prisma.document.update({
      where: { id: version.documentId },
      data: { status: DocumentStatus.FAILED },
    });
  }
}
