"use client";

import * as React from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STUB_NOTIFICATIONS = [
  {
    id: "n1",
    title: "GST return due tomorrow",
    body: "ABC Trading — Jul 2026 filing",
    time: "2h ago",
  },
  {
    id: "n2",
    title: "Client reply received",
    body: "Sharma Textiles uploaded Form 16",
    time: "Yesterday",
  },
  {
    id: "n3",
    title: "Review requested",
    body: "ITR AY 2025-26 is ready for partner review",
    time: "Yesterday",
  },
];

export function NotificationsBell() {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative text-[var(--muted)] hover:text-[var(--ink)]"
      >
        <Bell className="h-4 w-4" />
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
      </Button>

      <div
        className={cn(
          "absolute right-0 top-[calc(100%+0.5rem)] z-40 w-80 origin-top-right rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-2 shadow-[var(--shadow-soft)] transition-all duration-200",
          open
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-1 opacity-0",
        )}
      >
        <div className="flex items-center justify-between px-2 py-2">
          <p className="text-sm font-semibold text-[var(--ink)]">Notifications</p>
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">
            Stub
          </span>
        </div>
        <ul className="space-y-1">
          {STUB_NOTIFICATIONS.map((item) => (
            <li
              key={item.id}
              className="rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--accent-soft)]/60"
            >
              <p className="text-sm font-medium text-[var(--ink)]">{item.title}</p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{item.body}</p>
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                {item.time}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
