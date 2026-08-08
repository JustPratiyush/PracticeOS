"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Plus, Search } from "lucide-react";
import { EmptyState, FadeIn, PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet, apiSend, formatDate } from "@/lib/features/api-client";
import { DEMO_KNOWLEDGE, type DemoKnowledgeItem } from "@/lib/features/demo-data";

type KnowledgeStatus = DemoKnowledgeItem["status"];

type ArticleListItem = {
  id: string;
  title: string;
  status: KnowledgeStatus;
  tags: string[];
  createdBy: { name: string };
  publishedAt?: string | null;
  currentRevision?: { summary?: string | null } | null;
  updatedAt?: string;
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

export default function KnowledgePage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<KnowledgeStatus | "ALL">("ALL");
  const [items, setItems] = useState<ArticleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<"api" | "demo">("demo");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({ page: "1", pageSize: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (status !== "ALL") params.set("status", status);
      const res = await apiGet<{ items: ArticleListItem[] }>(
        `/api/knowledge?${params}`,
      );
      if (cancelled) return;
      if (res.ok) {
        setItems(res.data.items);
        setSource("api");
      } else {
        let filtered: ArticleListItem[] = DEMO_KNOWLEDGE.map((k) => ({
          id: k.id,
          title: k.title,
          status: k.status,
          tags: k.tags,
          createdBy: k.createdBy,
          publishedAt: k.publishedAt,
          currentRevision: { summary: k.summary },
        }));
        if (status !== "ALL") {
          filtered = filtered.filter((a) => a.status === status);
        }
        if (q.trim()) {
          const needle = q.trim().toLowerCase();
          filtered = filtered.filter(
            (a) =>
              a.title.toLowerCase().includes(needle) ||
              a.tags.some((t) => t.toLowerCase().includes(needle)),
          );
        }
        setItems(filtered);
        setSource("demo");
      }
      setLoading(false);
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [q, status]);

  async function propose() {
    const notes = window.prompt(
      "Describe the problem and how you solved it (AI will structure a draft if ANTHROPIC_API_KEY is set):",
      "Client had GSTR-2B mismatch; we reconciled ITC with books, then filed after manager review.",
    );
    if (notes === null) return;
    setCreating(true);
    setCreateError(null);
    const res = await apiSend<{ id: string }>("/api/knowledge", "POST", {
      title: "Knowledge draft",
      notes: notes.trim() || "Capture the SOP / checklist here.",
      tags: ["draft"],
      useAiDraft: true,
    });
    setCreating(false);
    if (!res.ok) {
      setCreateError(res.message || "Could not create draft — sign in first.");
      return;
    }
    window.location.href = `/app/knowledge/${res.data.id}`;
  }

  return (
    <FadeIn className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        eyebrow="Knowledge"
        title="Firm knowledge base"
        description="Propose → review → publish. Unpublished drafts never reach search or AI retrieval."
        actions={
          <Button size="sm" onClick={() => void propose()} disabled={creating}>
            <Plus className="h-4 w-4" />
            {creating ? "Creating…" : "Propose article"}
          </Button>
        }
      />

      {createError ? (
        <p className="text-xs text-[var(--danger)]">{createError}</p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search articles…"
            className="pl-9"
          />
        </div>
        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as KnowledgeStatus | "ALL")
          }
          className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 text-sm"
        >
          <option value="ALL">All statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="PENDING_REVIEW">Pending review</option>
          <option value="DRAFT">Draft</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      <p className="text-xs text-[var(--muted)]">
        {source === "demo"
          ? "Demo fallback — Manager review actions need live API + session."
          : `${items.length} articles`}
      </p>

      <section className="atmosphere-panel overflow-hidden rounded-3xl">
        {loading ? (
          <div className="px-5 py-16 text-center text-sm text-[var(--muted)]">
            Loading knowledge…
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No articles"
            description="Propose a draft from completed work, then send it for Manager review."
            action={
              <Button variant="secondary" onClick={() => void propose()}>
                Propose article
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {items.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/app/knowledge/${a.id}`}
                  className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-white/50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--ink)]">
                      {a.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-sm text-[var(--muted)]">
                      {a.currentRevision?.summary ||
                        a.tags.join(", ") ||
                        "No summary"}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {a.tags.slice(0, 4).map((t) => (
                        <Badge key={t} variant="outline">
                          {t}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <Badge variant={STATUS_VARIANT[a.status] ?? "secondary"}>
                      {a.status.replaceAll("_", " ")}
                    </Badge>
                    <span className="text-xs text-[var(--muted)]">
                      {a.createdBy.name}
                      {a.publishedAt
                        ? ` · ${formatDate(a.publishedAt)}`
                        : ""}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </FadeIn>
  );
}
