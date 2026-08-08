"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Building2, Search } from "lucide-react";
import { EmptyState, FadeIn, PageHeader } from "@/components/shared";
import { CreateClientDialog } from "@/components/features/create-client-dialog";
import { Input } from "@/components/ui/input";
import { apiGet, formatDate } from "@/lib/features/api-client";
import {
  DEMO_CLIENTS,
  type DemoClientListItem,
} from "@/lib/features/demo-data";

type ListResponse = {
  items: DemoClientListItem[];
  page: number;
  pageSize: number;
  total: number;
};

export default function ClientsPage() {
  const [q, setQ] = useState("");
  const [archived, setArchived] = useState(false);
  const [items, setItems] = useState<DemoClientListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<"api" | "demo">("demo");
  const [canCreate, setCanCreate] = useState(false);

  useEffect(() => {
    void (async () => {
      const me = await apiGet<{ role: string }>("/api/me");
      if (me.ok) {
        setCanCreate(me.data.role === "PARTNER" || me.data.role === "MANAGER");
      }
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams({
        page: "1",
        pageSize: "25",
        archived: archived ? "true" : "false",
      });
      if (q.trim()) params.set("q", q.trim());
      const res = await apiGet<ListResponse>(`/api/clients?${params}`);
      if (cancelled) return;
      if (res.ok) {
        setItems(res.data.items);
        setTotal(res.data.total);
        setSource("api");
      } else {
        const filtered = DEMO_CLIENTS.filter((c) => {
          if (!q.trim()) return true;
          const needle = q.trim().toLowerCase();
          return (
            c.legalName.toLowerCase().includes(needle) ||
            c.tradeName?.toLowerCase().includes(needle) ||
            c.pan?.toLowerCase().includes(needle) ||
            c.gstin?.toLowerCase().includes(needle)
          );
        });
        setItems(filtered);
        setTotal(filtered.length);
        setSource("demo");
      }
      setLoading(false);
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [q, archived]);

  const subtitle = useMemo(() => {
    if (source === "demo") {
      return "Demo fallback — sign in as partner@demo.firm / password123 after seed for live data.";
    }
    return `${total} client${total === 1 ? "" : "s"} · searchable by name, PAN, GSTIN`;
  }, [source, total]);

  return (
    <FadeIn className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        eyebrow="Clients"
        title="Client directory"
        description="Open a workspace — identity, jobs, documents, timeline, and AI in one place."
        actions={<CreateClientDialog canCreate={canCreate} />}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, PAN, GSTIN…"
            className="pl-9"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => setArchived(e.target.checked)}
            className="rounded border-[var(--border-strong)]"
          />
          Show archived
        </label>
      </div>

      <p className="text-xs text-[var(--muted)]">{subtitle}</p>

      <section className="atmosphere-panel overflow-hidden rounded-3xl">
        {loading ? (
          <div className="px-5 py-16 text-center text-sm text-[var(--muted)]">
            Loading clients…
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No clients found"
            description="Try a different search, or create a client as Manager."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
                  <th className="px-5 py-3.5 font-semibold">Legal name</th>
                  <th className="px-3 py-3.5 font-semibold">PAN</th>
                  <th className="px-3 py-3.5 font-semibold">GSTIN</th>
                  <th className="px-3 py-3.5 font-semibold">Active jobs</th>
                  <th className="px-5 py-3.5 font-semibold">Next due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {items.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-white/45">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/app/clients/${c.id}`}
                        className="group block min-w-0"
                      >
                        <span className="font-medium text-[var(--ink)] group-hover:text-[var(--teal)]">
                          {c.legalName}
                        </span>
                        {c.tradeName ? (
                          <span className="mt-0.5 block text-xs text-[var(--muted)]">
                            {c.tradeName}
                            {c.city ? ` · ${c.city}` : ""}
                          </span>
                        ) : null}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[var(--foreground)]">
                      {c.pan ?? "—"}
                    </td>
                    <td className="px-3 py-3.5 font-mono text-xs text-[var(--muted)]">
                      {c.gstin ?? "—"}
                    </td>
                    <td className="px-3 py-3.5 tabular-nums">{c.activeJobCount}</td>
                    <td className="px-5 py-3.5 text-[var(--muted)]">
                      {formatDate(c.nextDueDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </FadeIn>
  );
}
