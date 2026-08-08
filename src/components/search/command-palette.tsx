"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Briefcase,
  Building2,
  FileText,
  Loader2,
  Search,
} from "lucide-react";
import {
  EMPTY_SEARCH_RESULTS,
  SEARCH_GROUP_LABELS,
  flattenSearchResults,
  getMockSearchResults,
  normalizeApiSearchResponse,
  type SearchGroupKey,
  type SearchResults,
} from "@/lib/command-search";
import { cn } from "@/lib/utils";

const GROUP_ICONS: Record<SearchGroupKey, React.ElementType> = {
  clients: Building2,
  jobs: Briefcase,
  documents: FileText,
  knowledge: BookOpen,
};

async function fetchSearch(query: string): Promise<SearchResults> {
  try {
    const res = await fetch(
      `/api/search?q=${encodeURIComponent(query)}&limit=8`,
      { method: "GET" },
    );
    if (!res.ok) return getMockSearchResults(query);
    const data = await res.json();
    return normalizeApiSearchResponse(data, query);
  } catch {
    return getMockSearchResults(query);
  }
}

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [results, setResults] = React.useState<SearchResults>(EMPTY_SEARCH_RESULTS);

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(EMPTY_SEARCH_RESULTS);
      setLoading(false);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 1) {
      setResults(EMPTY_SEARCH_RESULTS);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const handle = window.setTimeout(async () => {
      const next = await fetchSearch(q);
      if (!cancelled) {
        setResults(next);
        setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, open]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const flat = flattenSearchResults(results);
  const hasQuery = query.trim().length > 0;

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50">
          <motion.button
            type="button"
            aria-label="Close search"
            className="absolute inset-0 bg-[rgba(15,23,20,0.45)] backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onOpenChange(false)}
          />
          <div className="pointer-events-none absolute inset-x-0 top-[12vh] flex justify-center px-4">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              className="pointer-events-auto w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-[0_30px_80px_rgba(15,23,20,0.28)]"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Command shouldFilter={false} className="bg-transparent">
                <div className="flex items-center gap-3 border-b border-[var(--border)] px-4">
                  <Search className="h-4 w-4 text-[var(--muted)]" />
                  <Command.Input
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Search clients, jobs, documents, knowledge…"
                    className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-[var(--muted-foreground)]"
                  />
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--teal)]" />
                  ) : (
                    <kbd className="hidden rounded-md border border-[var(--border)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)] sm:inline">
                      ESC
                    </kbd>
                  )}
                </div>

                <Command.List className="max-h-[22rem] overflow-y-auto p-2">
                  {!hasQuery ? (
                    <div className="px-3 py-8 text-center text-sm text-[var(--muted)]">
                      Type a PAN, client name, or job title
                    </div>
                  ) : null}

                  {hasQuery && !loading && flat.length === 0 ? (
                    <Command.Empty className="px-3 py-8 text-center text-sm text-[var(--muted)]">
                      No results for “{query.trim()}”
                    </Command.Empty>
                  ) : null}

                  {(Object.keys(SEARCH_GROUP_LABELS) as SearchGroupKey[]).map(
                    (group) => {
                      const items = results[group];
                      if (!items.length) return null;
                      const Icon = GROUP_ICONS[group];
                      return (
                        <Command.Group
                          key={group}
                          heading={SEARCH_GROUP_LABELS[group]}
                          className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:text-[var(--muted)]"
                        >
                          {items.map((item) => (
                            <Command.Item
                              key={`${group}-${item.id}`}
                              value={`${group}-${item.id}-${item.title}`}
                              onSelect={() => {
                                onOpenChange(false);
                                router.push(item.href);
                              }}
                              className={cn(
                                "flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-sm aria-selected:bg-[var(--accent-soft)]",
                              )}
                            >
                              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal)]" />
                              <div className="min-w-0">
                                <div className="truncate font-medium text-[var(--ink)]">
                                  {item.title}
                                </div>
                                {item.subtitle ? (
                                  <div className="truncate text-xs text-[var(--muted)]">
                                    {item.subtitle}
                                  </div>
                                ) : null}
                              </div>
                            </Command.Item>
                          ))}
                        </Command.Group>
                      );
                    },
                  )}
                </Command.List>
              </Command>
            </motion.div>
          </div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
