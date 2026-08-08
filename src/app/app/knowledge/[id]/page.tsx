"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Send, X } from "lucide-react";
import { FadeIn, PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { apiGet, apiSend, formatDate } from "@/lib/features/api-client";
import { DEMO_KNOWLEDGE } from "@/lib/features/demo-data";

type KnowledgeStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "REJECTED";

type Article = {
  id: string;
  title: string;
  status: KnowledgeStatus;
  tags: string[];
  createdBy: { name: string; role?: string };
  reviewedBy?: { name: string } | null;
  publishedAt?: string | null;
  currentRevision?: {
    summary: string;
    bodyMarkdown: string;
    revisionNumber?: number;
  } | null;
  client?: { id: string; legalName: string } | null;
  sourceJob?: { id: string; title: string } | null;
};

const STATUS_VARIANT: Record<
  KnowledgeStatus,
  "secondary" | "warning" | "success" | "danger"
> = {
  DRAFT: "secondary",
  PENDING_REVIEW: "warning",
  PUBLISHED: "success",
  REJECTED: "danger",
};

export default function KnowledgeDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [article, setArticle] = useState<Article | null>(null);
  const [source, setSource] = useState<"api" | "demo">("demo");
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await apiGet<Article>(`/api/knowledge/${id}`);
    if (res.ok) {
      setArticle(res.data);
      setTitle(res.data.title);
      setBody(res.data.currentRevision?.bodyMarkdown ?? "");
      setSource("api");
    } else {
      const demo =
        DEMO_KNOWLEDGE.find((k) => k.id === id) ?? DEMO_KNOWLEDGE[0]!;
      const mapped: Article = {
        id: demo.id,
        title: demo.title,
        status: demo.status,
        tags: demo.tags,
        createdBy: demo.createdBy,
        publishedAt: demo.publishedAt,
        currentRevision: {
          summary: demo.summary,
          bodyMarkdown: demo.bodyMarkdown,
        },
      };
      setArticle(mapped);
      setTitle(mapped.title);
      setBody(mapped.currentRevision?.bodyMarkdown ?? "");
      setSource("demo");
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    setBusy("save");
    setMessage(null);
    const res = await apiSend(`/api/knowledge/${id}`, "PATCH", {
      title,
      bodyMarkdown: body,
      summary: body.slice(0, 160),
    });
    setBusy(null);
    setMessage(res.ok ? "Saved." : res.message || "Save failed");
    if (res.ok) void load();
  }

  async function submit() {
    setBusy("submit");
    setMessage(null);
    await saveQuiet();
    const res = await apiSend(`/api/knowledge/${id}/submit`, "POST", {});
    setBusy(null);
    setMessage(res.ok ? "Submitted for review." : res.message || "Submit failed");
    if (res.ok) void load();
  }

  async function publish() {
    setBusy("publish");
    setMessage(null);
    const res = await apiSend(`/api/knowledge/${id}/publish`, "POST", {});
    setBusy(null);
    setMessage(res.ok ? "Published." : res.message || "Publish failed");
    if (res.ok) void load();
  }

  async function reject() {
    setBusy("reject");
    setMessage(null);
    const res = await apiSend(`/api/knowledge/${id}/reject`, "POST", {
      reason: rejectReason || "Needs revision",
    });
    setBusy(null);
    setMessage(res.ok ? "Rejected." : res.message || "Reject failed");
    if (res.ok) void load();
  }

  async function saveQuiet() {
    await apiSend(`/api/knowledge/${id}`, "PATCH", {
      title,
      bodyMarkdown: body,
      summary: body.slice(0, 160),
    });
  }

  if (loading || !article) {
    return (
      <div className="mx-auto max-w-3xl py-16 text-sm text-[var(--muted)]">
        Loading article…
      </div>
    );
  }

  const editable =
    article.status === "DRAFT" || article.status === "REJECTED";
  const canSubmit = article.status === "DRAFT" || article.status === "REJECTED";
  const canReview = article.status === "PENDING_REVIEW";

  return (
    <FadeIn className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link
          href="/app/knowledge"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] transition-colors hover:text-[var(--teal)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Knowledge
        </Link>
      </div>

      <PageHeader
        eyebrow="Knowledge article"
        title={article.title}
        description={
          [
            `By ${article.createdBy.name}`,
            article.sourceJob ? `From job: ${article.sourceJob.title}` : null,
            article.publishedAt
              ? `Published ${formatDate(article.publishedAt)}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")
        }
        actions={
          <Badge variant={STATUS_VARIANT[article.status]}>
            {article.status.replaceAll("_", " ")}
          </Badge>
        }
      />

      {source === "demo" ? (
        <p className="text-xs text-[var(--warning)]">
          Demo fallback — Manager publish/reject needs live API + session.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {article.tags.map((t) => (
          <Badge key={t} variant="outline">
            {t}
          </Badge>
        ))}
      </div>

      <section className="atmosphere-panel space-y-5 rounded-3xl p-5 sm:p-6">
        {editable ? (
          <>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                Title
              </label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                Body (markdown)
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={16}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2.5 font-mono text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              />
            </div>
          </>
        ) : (
          <article className="prose-sm space-y-3 text-[var(--foreground)]">
            {article.currentRevision?.summary ? (
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                {article.currentRevision.summary}
              </p>
            ) : null}
            <Separator />
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
              {article.currentRevision?.bodyMarkdown || body}
            </pre>
          </article>
        )}

        <Separator />

        <div className="flex flex-wrap gap-2">
          {editable ? (
            <Button
              size="sm"
              variant="outline"
              disabled={!!busy}
              onClick={() => void save()}
            >
              {busy === "save" ? "Saving…" : "Save draft"}
            </Button>
          ) : null}
          {canSubmit ? (
            <Button
              size="sm"
              disabled={!!busy}
              onClick={() => void submit()}
            >
              <Send className="h-4 w-4" />
              {busy === "submit" ? "Submitting…" : "Submit for review"}
            </Button>
          ) : null}
          {canReview ? (
            <>
              <Button
                size="sm"
                disabled={!!busy}
                onClick={() => void publish()}
              >
                <Check className="h-4 w-4" />
                {busy === "publish" ? "Publishing…" : "Publish"}
              </Button>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <Input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Reject reason"
                  className="min-w-[12rem] flex-1"
                />
                <Button
                  size="sm"
                  variant="danger"
                  disabled={!!busy}
                  onClick={() => void reject()}
                >
                  <X className="h-4 w-4" />
                  Reject
                </Button>
              </div>
            </>
          ) : null}
        </div>

        {message ? (
          <p className="text-xs text-[var(--muted)]">{message}</p>
        ) : null}

        <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
          Manager flow: DRAFT → PENDING_REVIEW → PUBLISHED / REJECTED. Only
          published articles enter search and AI retrieval.
        </p>
      </section>
    </FadeIn>
  );
}
