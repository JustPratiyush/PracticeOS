"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet, apiSend } from "@/lib/features/api-client";

const JOB_TYPES = [
  "GST_RETURN",
  "ITR",
  "TDS",
  "AUDIT",
  "INCORPORATION",
  "ROC",
  "OTHER",
];

type UserOption = { id: string; name: string; email: string; role: string };

type Props = {
  clientId: string;
  clientName?: string;
  canCreate: boolean;
};

export function CreateJobDialog({ clientId, clientName, canCreate }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    jobType: "GST_RETURN",
    periodLabel: "",
    priority: "MEDIUM",
    dueDate: "",
    description: "",
    assigneeId: "",
  });

  useEffect(() => {
    if (!open) return;
    void (async () => {
      const res = await apiGet<{ items: UserOption[] }>("/api/users");
      if (res.ok) setUsers(res.data.items ?? []);
    })();
  }, [open]);

  if (!canCreate) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await apiSend<{ id: string }>("/api/jobs", "POST", {
      clientId,
      title: form.title.trim(),
      jobType: form.jobType,
      periodLabel: form.periodLabel.trim() || null,
      priority: form.priority,
      dueDate: form.dueDate || null,
      description: form.description.trim() || null,
      assigneeId: form.assigneeId || null,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message || "Could not create job");
      return;
    }
    setOpen(false);
    router.push(`/app/jobs/${res.data.id}`);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        New job
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--ink)]/40 p-4 sm:items-center">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="Close"
            onClick={() => !saving && setOpen(false)}
          />
          <form
            onSubmit={(e) => void submit(e)}
            className="relative z-10 w-full max-w-lg space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--paper)] p-6 shadow-xl"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
                New job
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {clientName ? `For ${clientName}` : "Book work against this client"}
              </p>
            </div>

            <div className="grid gap-3">
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Title *</span>
                <Input
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="GST Return — Jul 2026"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm">
                  <span className="text-[var(--muted)]">Type</span>
                  <select
                    className="flex h-10 w-full rounded-xl border border-[var(--border-strong)] bg-white/70 px-3 text-sm"
                    value={form.jobType}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, jobType: e.target.value }))
                    }
                  >
                    {JOB_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="text-[var(--muted)]">Period</span>
                  <Input
                    value={form.periodLabel}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, periodLabel: e.target.value }))
                    }
                    placeholder="Jul 2026"
                  />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="text-[var(--muted)]">Priority</span>
                  <select
                    className="flex h-10 w-full rounded-xl border border-[var(--border-strong)] bg-white/70 px-3 text-sm"
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priority: e.target.value }))
                    }
                  >
                    {["LOW", "MEDIUM", "HIGH", "URGENT"].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="text-[var(--muted)]">Due date</span>
                  <Input
                    type="date"
                    value={form.dueDate}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, dueDate: e.target.value }))
                    }
                  />
                </label>
              </div>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Assign to</span>
                <select
                  className="flex h-10 w-full rounded-xl border border-[var(--border-strong)] bg-white/70 px-3 text-sm"
                  value={form.assigneeId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, assigneeId: e.target.value }))
                  }
                >
                  <option value="">Unassigned (Draft)</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Notes</span>
                <textarea
                  className="min-h-[80px] w-full rounded-xl border border-[var(--border-strong)] bg-white/70 px-3 py-2 text-sm"
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                />
              </label>
            </div>

            {error ? (
              <p className="text-sm text-[var(--danger)]">{error}</p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.title.trim()}>
                {saving ? "Saving…" : "Create job"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
