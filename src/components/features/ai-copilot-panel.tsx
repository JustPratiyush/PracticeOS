"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/features/api-client";

type Citation = {
  chunkId?: string;
  sourceType?: string;
  documentId?: string;
  knowledgeId?: string;
  title: string;
  excerpt: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
};

function mockLocalAnswer(question: string, clientLabel?: string): ChatMessage {
  return {
    id: `local-${Date.now()}`,
    role: "assistant",
    content: [
      "*(Local mock — AI API unavailable. Sign in + seed for grounded answers.)*",
      "",
      clientLabel ? `Scope: ${clientLabel}` : "",
      "",
      `For “${question.trim()}”: check the client’s READY documents and published knowledge SOPs, confirm figures against source PDFs, and escalate edge cases to a Manager before filing.`,
      "",
      "AI assists; a human remains responsible.",
    ]
      .filter(Boolean)
      .join("\n"),
    citations: [],
  };
}

export function AiCopilotPanel({
  clientId,
  jobId,
  clientLabel,
  compact,
}: {
  clientId: string;
  jobId?: string | null;
  clientLabel?: string;
  compact?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send() {
    const q = input.trim();
    if (!q || busy) return;
    setInput("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: q,
    };
    setMessages((m) => [...m, userMsg]);
    setBusy(true);
    setHint(null);

    const res = await apiSend<{
      conversationId?: string;
      assistantMessage?: {
        id: string;
        role: string;
        content: string;
        citations?: Citation[];
      };
      content?: string;
      citations?: Citation[];
      id?: string;
    }>("/api/ai/ask", "POST", {
      content: q,
      clientId,
      jobId: jobId ?? null,
      conversationId,
    });

    if (!res.ok) {
      // Fallback to conversation messages route
      let convId = conversationId;
      if (!convId) {
        const created = await apiSend<{ id: string }>(
          "/api/ai/conversations",
          "POST",
          { clientId, jobId: jobId ?? null },
        );
        if (created.ok) {
          convId = created.data.id;
          setConversationId(convId);
        }
      }
      if (convId) {
        const msg = await apiSend<{
          assistantMessage: {
            id: string;
            content: string;
            citations?: Citation[];
          };
        }>(`/api/ai/conversations/${convId}/messages`, "POST", { content: q });
        if (msg.ok) {
          setMessages((m) => [
            ...m,
            {
              id: msg.data.assistantMessage.id,
              role: "assistant",
              content: msg.data.assistantMessage.content,
              citations: msg.data.assistantMessage.citations ?? [],
            },
          ]);
          setBusy(false);
          return;
        }
      }
      setMessages((m) => [...m, mockLocalAnswer(q, clientLabel)]);
      setHint(res.message || "AI unavailable — showed local mock.");
      setBusy(false);
      return;
    }

    if (res.data.conversationId) {
      setConversationId(res.data.conversationId);
    }
    const a = res.data.assistantMessage;
    const content = a?.content ?? res.data.content ?? "";
    const citations = a?.citations ?? res.data.citations ?? [];
    setMessages((m) => [
      ...m,
      {
        id: a?.id ?? res.data.id ?? `a-${Date.now()}`,
        role: "assistant",
        content,
        citations,
      },
    ]);
    setBusy(false);
  }

  return (
    <div
      className={
        compact
          ? "flex h-full min-h-[22rem] flex-col"
          : "flex h-full min-h-[28rem] flex-col"
      }
    >
      <div className="flex items-start gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--teal)]">
          <Sparkles className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-lg tracking-tight text-[var(--ink)]">
            Ask AI
          </h3>
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Scoped to this client
            {jobId ? " + job" : ""}. Grounded in documents & published knowledge.
            AI assists; human remains responsible.
          </p>
        </div>
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <div className="rounded-2xl bg-black/[0.03] px-4 py-3 text-sm text-[var(--muted)]">
            Try: “What ITC issues are open?” or “Summarise the GST late fee SOP for
            this filing.”
          </div>
        ) : null}
        {messages.map((m) => (
          <div
            key={m.id}
            className={
              m.role === "user"
                ? "ml-8 rounded-2xl bg-[var(--teal)] px-3.5 py-2.5 text-sm text-white"
                : "mr-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--foreground)]"
            }
          >
            <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
            {m.citations && m.citations.length > 0 ? (
              <ul className="mt-3 space-y-1.5 border-t border-[var(--border)] pt-2">
                {m.citations.map((c, i) => (
                  <li key={`${c.chunkId ?? i}`} className="text-[11px] text-[var(--muted)]">
                    <span className="font-semibold text-[var(--teal)]">
                      [{i + 1}] {c.title}
                    </span>
                    {" — "}
                    {c.excerpt}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
        {busy ? (
          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Thinking…
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {hint ? (
        <p className="mt-2 text-[11px] text-[var(--warning)]">{hint}</p>
      ) : null}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this client…"
          className="flex h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        />
        <Button type="submit" size="default" disabled={busy || !input.trim()}>
          Ask
        </Button>
      </form>
    </div>
  );
}
