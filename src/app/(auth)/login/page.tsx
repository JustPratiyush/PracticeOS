"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { FadeIn } from "@/components/shared/fade-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DEMO_ACCOUNTS = [
  { email: "partner@demo.firm", role: "Partner" },
  { email: "manager@demo.firm", role: "Manager" },
  { email: "employee@demo.firm", role: "Employee" },
] as const;

const DEMO_PASSWORD = "password123";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string>(DEMO_ACCOUNTS[0].email);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          (body as { message?: string }).message ?? "Invalid email or password",
        );
        setLoading(false);
        return;
      }
      router.push("/app");
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-0 h-[28rem] w-[28rem] rounded-full bg-[rgba(13,110,106,0.18)] blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[24rem] w-[24rem] rounded-full bg-[rgba(26,61,50,0.16)] blur-3xl" />
      </div>

      <div className="relative mx-auto flex w-full max-w-6xl flex-col justify-center px-6 py-16 lg:grid lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-10">
        <FadeIn className="mb-12 max-w-xl lg:mb-0 lg:self-center">
          <p className="font-display text-5xl tracking-tight text-[var(--ink)] sm:text-6xl">
            Practice OS
          </p>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[var(--muted)] sm:text-lg">
            The operating system for your CA practice — client workspaces, jobs,
            documents, and firm knowledge in one calm surface.
          </p>
          <div className="mt-8 h-px w-24 bg-[var(--teal)]/40" />
          <p className="mt-6 text-sm text-[var(--muted-foreground)]">
            Internal staff access only.
          </p>
        </FadeIn>

        <FadeIn delay={0.08} className="w-full max-w-md lg:justify-self-end">
          <div className="atmosphere-panel rounded-3xl p-7 sm:p-8">
            <h1 className="font-display text-2xl tracking-tight text-[var(--ink)]">
              Sign in
            </h1>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              Continue to your firm workspace.
            </p>

            <form onSubmit={onSubmit} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]"
                >
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]"
                >
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>

              {error ? (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              ) : null}

              <Button type="submit" className="mt-2 w-full" size="lg" disabled={loading}>
                {loading ? "Signing in…" : "Enter workspace"}
                {!loading ? <ArrowRight className="h-4 w-4" /> : null}
              </Button>
            </form>

            <div className="mt-6 border-t border-[var(--border)] pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                Demo accounts
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Password for all: <span className="font-medium text-[var(--ink)]">{DEMO_PASSWORD}</span>
              </p>
              <ul className="mt-3 space-y-1.5">
                {DEMO_ACCOUNTS.map((account) => (
                  <li key={account.email}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-[rgba(13,110,106,0.08)]"
                      onClick={() => {
                        setEmail(account.email);
                        setPassword(DEMO_PASSWORD);
                        setError(null);
                      }}
                    >
                      <span className="truncate text-[var(--ink)]">{account.email}</span>
                      <span className="ml-3 shrink-0 text-xs text-[var(--muted)]">
                        {account.role}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
