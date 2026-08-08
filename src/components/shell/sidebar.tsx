"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  BookOpen,
  Briefcase,
  Building2,
  LayoutDashboard,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}[] = [
  { href: "/app", label: "My Work", icon: LayoutDashboard, exact: true },
  { href: "/app/clients", label: "Clients", icon: Building2 },
  { href: "/app/jobs", label: "Jobs", icon: Briefcase },
  { href: "/app/knowledge", label: "Knowledge", icon: BookOpen },
];

export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex h-full w-[15.5rem] shrink-0 flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)]",
        className,
      )}
    >
      <div className="px-5 pb-2 pt-6">
        <Link href="/app" className="group block">
          <p className="font-display text-[1.35rem] leading-none tracking-tight text-white">
            Practice OS
          </p>
          <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--sidebar-muted)] transition-colors group-hover:text-[#c9dbd3]">
            CA Firm Workspace
          </p>
        </Link>
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-1 px-3">
        {NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active
                  ? "text-white"
                  : "text-[var(--sidebar-muted)] hover:bg-white/[0.04] hover:text-[#dce8e2]",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-xl bg-[var(--sidebar-active)]"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" strokeWidth={1.75} />
              <span className="relative z-10 font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-white/[0.06] p-3">
        <Link
          href="/app/settings/users"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[var(--sidebar-muted)] transition-colors hover:bg-white/[0.04] hover:text-[#dce8e2]"
        >
          <Settings className="h-4 w-4" strokeWidth={1.75} />
          <span className="font-medium">Settings</span>
        </Link>
        <div className="mt-2 rounded-xl px-3 py-3">
          <p className="text-xs font-medium text-[#d7e5de]">Demo Partner</p>
          <p className="mt-0.5 truncate text-[11px] text-[var(--sidebar-muted)]">
            partner@demo.firm
          </p>
        </div>
      </div>
    </aside>
  );
}
