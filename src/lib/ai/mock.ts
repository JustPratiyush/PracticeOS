import { prisma } from "@/lib/db";
import { parseJson } from "@/lib/json";

export type Citation = {
  chunkId: string;
  sourceType: string;
  documentId?: string;
  knowledgeId?: string;
  title: string;
  excerpt: string;
};

/** Keyword retrieval over seeded chunks — prototype substitute for embeddings. */
export async function retrieveContext(opts: {
  question: string;
  clientId?: string | null;
  jobId?: string | null;
  limit?: number;
}) {
  const limit = opts.limit ?? 6;
  const terms = opts.question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2)
    .slice(0, 8);

  const chunks = await prisma.documentChunk.findMany({
    where: {
      OR: [
        opts.clientId ? { clientId: opts.clientId } : undefined,
        opts.jobId ? { jobId: opts.jobId } : undefined,
        { sourceType: "KNOWLEDGE_REVISION" },
      ].filter(Boolean) as object[],
    },
    take: 80,
    include: {
      documentVersion: {
        include: { document: { select: { id: true, title: true } } },
      },
      knowledgeRevision: {
        include: { article: { select: { id: true, title: true } } },
      },
    },
  });

  const scored = chunks
    .map((chunk) => {
      const lower = chunk.content.toLowerCase();
      const score = terms.reduce(
        (acc, t) => acc + (lower.includes(t) ? 1 : 0),
        lower.includes(opts.question.toLowerCase()) ? 3 : 0,
      );
      return { chunk, score };
    })
    .filter((s) => s.score > 0 || terms.length === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // If nothing matched, still return a few scoped chunks
  const picked =
    scored.length > 0
      ? scored
      : chunks.slice(0, Math.min(limit, 3)).map((chunk) => ({ chunk, score: 0 }));

  const citations: Citation[] = picked.map(({ chunk }) => {
    if (chunk.sourceType === "KNOWLEDGE_REVISION" && chunk.knowledgeRevision) {
      return {
        chunkId: chunk.id,
        sourceType: chunk.sourceType,
        knowledgeId: chunk.knowledgeRevision.article.id,
        title: chunk.knowledgeRevision.article.title,
        excerpt: chunk.content.slice(0, 180),
      };
    }
    return {
      chunkId: chunk.id,
      sourceType: chunk.sourceType,
      documentId: chunk.documentVersion?.document.id,
      title: chunk.documentVersion?.document.title ?? "Document",
      excerpt: chunk.content.slice(0, 180),
    };
  });

  const contextText = picked
    .map(
      ({ chunk }, i) =>
        `[${i + 1}] (${citations[i]?.title})\n${chunk.content.slice(0, 600)}`,
    )
    .join("\n\n");

  return { citations, contextText };
}

export async function mockAnswer(opts: {
  question: string;
  clientId?: string | null;
  jobId?: string | null;
}): Promise<{ content: string; citations: Citation[]; model: string }> {
  const { citations, contextText } = await retrieveContext(opts);

  let clientLine = "";
  if (opts.clientId) {
    const client = await prisma.client.findUnique({
      where: { id: opts.clientId },
      select: { legalName: true, pan: true, gstin: true, entityType: true },
    });
    if (client) {
      clientLine = `Client: ${client.legalName}${client.pan ? ` (PAN ${client.pan})` : ""}${client.gstin ? `, GSTIN ${client.gstin}` : ""}${client.entityType ? `, ${client.entityType}` : ""}.`;
    }
  }

  let jobLine = "";
  if (opts.jobId) {
    const job = await prisma.job.findUnique({
      where: { id: opts.jobId },
      select: { title: true, status: true, jobType: true, periodLabel: true },
    });
    if (job) {
      jobLine = `Job: ${job.title} [${job.jobType}] — status ${job.status}${job.periodLabel ? `, period ${job.periodLabel}` : ""}.`;
    }
  }

  const content = [
    `*(Mock AI — set ANTHROPIC_API_KEY for live Claude. AI assists; a human remains responsible.)*`,
    ``,
    clientLine,
    jobLine,
    ``,
    `Based on firm records related to your question (“${opts.question.trim()}”):`,
    ``,
    contextText
      ? citations
          .slice(0, 3)
          .map(
            (c, i) =>
              `${i + 1}. **${c.title}** — ${c.excerpt}${c.excerpt.length >= 180 ? "…" : ""}`,
          )
          .join("\n")
      : "No strong matches in seeded documents/knowledge. Check the client workspace documents or published SOPs.",
    ``,
    `Suggested next steps: confirm figures against the source PDF, apply the relevant published SOP, and escalate edge cases to the Manager before filing.`,
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  return { content, citations, model: "mock-grounded" };
}

export async function anthropicAnswer(opts: {
  question: string;
  clientId?: string | null;
  jobId?: string | null;
}): Promise<{ content: string; citations: Citation[]; model: string } | null> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) return null;

  const { citations, contextText } = await retrieveContext(opts);

  const system = `You are the AI copilot for an Indian Chartered Accountant firm Practice OS.
Answer using ONLY the provided firm context when possible. Cite sources by number like [1].
Remind that AI assists and a human remains responsible. Be concise and practical.`;

  const user = `Context:\n${contextText || "(no chunks)"}\n\nQuestion: ${opts.question}`;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:
          process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514",
        max_tokens: 1024,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });

    if (!res.ok) {
      console.error("Anthropic error", res.status, await res.text());
      return null;
    }
    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
      model?: string;
    };
    const text = data.content?.find((c) => c.type === "text")?.text;
    if (!text) return null;
    return {
      content: text,
      citations,
      model: data.model ?? "claude",
    };
  } catch {
    return null;
  }
}

/** Draft a knowledge article from free-text notes (Claude when keyed). */
export async function draftKnowledgeArticle(opts: {
  notes: string;
  titleHint?: string;
  jobTitle?: string | null;
  clientName?: string | null;
}): Promise<{
  title: string;
  summary: string;
  bodyMarkdown: string;
  tags: string[];
  model: string;
}> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  const fallback = {
    title: opts.titleHint?.trim() || "Knowledge draft",
    summary: opts.notes.trim().slice(0, 200),
    bodyMarkdown: [
      "## Problem",
      "",
      opts.notes.trim() || "(add problem)",
      "",
      "## Approach",
      "",
      "1. …",
      "",
      "## Checklist",
      "",
      "- [ ] Confirm source documents",
      "- [ ] Apply firm SOP",
      "- [ ] Manager review before filing",
      "",
      "## Pitfalls",
      "",
      "- …",
    ].join("\n"),
    tags: ["draft"],
    model: "mock-draft",
  };

  if (!key) return fallback;

  const system = `You help an Indian CA firm capture institutional knowledge.
Return ONLY valid JSON with keys: title (string), summary (string <= 200 chars), bodyMarkdown (markdown with Problem/Approach/Checklist/Pitfalls), tags (string array, lowercase).
No preamble.`;

  const user = `Client: ${opts.clientName ?? "n/a"}
Job: ${opts.jobTitle ?? "n/a"}
Title hint: ${opts.titleHint ?? "n/a"}
Notes:
${opts.notes}`;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model:
          process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514",
        max_tokens: 1500,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      content?: { type: string; text?: string }[];
      model?: string;
    };
    const text = data.content?.find((c) => c.type === "text")?.text ?? "";
    const jsonStart = text.indexOf("{");
    const jsonEnd = text.lastIndexOf("}");
    if (jsonStart < 0 || jsonEnd < 0) return fallback;
    const parsed = JSON.parse(text.slice(jsonStart, jsonEnd + 1)) as {
      title?: string;
      summary?: string;
      bodyMarkdown?: string;
      tags?: string[];
    };
    return {
      title: parsed.title?.trim() || fallback.title,
      summary: parsed.summary?.trim() || fallback.summary,
      bodyMarkdown: parsed.bodyMarkdown?.trim() || fallback.bodyMarkdown,
      tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : fallback.tags,
      model: data.model ?? "claude",
    };
  } catch {
    return fallback;
  }
}

export function serializeCitations(citations: Citation[]): string {
  return JSON.stringify(citations);
}

export function deserializeCitations(raw: string | null): Citation[] {
  return parseJson<Citation[]>(raw, []);
}
