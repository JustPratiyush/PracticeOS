"use client";

import { Search } from "lucide-react";
import { MobileNav } from "@/components/shell/mobile-nav";
import { NotificationsBell } from "@/components/shell/notifications-bell";
import { Button } from "@/components/ui/button";

export function Topbar({ onOpenSearch }: { onOpenSearch: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[rgba(243,241,236,0.72)] backdrop-blur-xl">
      <div className="relative flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <MobileNav />
          <button
            type="button"
            onClick={onOpenSearch}
            className="group flex h-9 w-full max-w-md items-center gap-2 rounded-xl border border-[var(--border)] bg-white/55 px-3 text-left text-sm text-[var(--muted)] shadow-sm transition-colors hover:border-[var(--border-strong)] hover:bg-white/80"
          >
            <Search className="h-3.5 w-3.5 text-[var(--teal)]" />
            <span className="flex-1 truncate">Search clients, jobs, documents…</span>
            <kbd className="hidden rounded-md border border-[var(--border)] bg-white/70 px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)] sm:inline">
              ⌘K
            </kbd>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <NotificationsBell />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="hidden text-[var(--muted)] sm:inline-flex"
            onClick={onOpenSearch}
          >
            Search
          </Button>
        </div>
      </div>
    </header>
  );
}
