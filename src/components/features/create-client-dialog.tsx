"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiSend } from "@/lib/features/api-client";

type Props = {
  /** If false, show disabled button (Employee). */
  canCreate: boolean;
};

export function CreateClientDialog({ canCreate }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    legalName: "",
    tradeName: "",
    pan: "",
    gstin: "",
    entityType: "Pvt Ltd",
    primaryEmail: "",
    primaryPhone: "",
    city: "",
    state: "",
  });

  if (!canCreate) {
    return (
      <Button size="sm" variant="outline" disabled title="Managers and Partners only">
        New client
      </Button>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await apiSend<{ id: string }>("/api/clients", "POST", {
      legalName: form.legalName.trim(),
      tradeName: form.tradeName.trim() || null,
      pan: form.pan.trim() || null,
      gstin: form.gstin.trim() || null,
      entityType: form.entityType.trim() || null,
      primaryEmail: form.primaryEmail.trim() || null,
      primaryPhone: form.primaryPhone.trim() || null,
      city: form.city.trim() || null,
      state: form.state.trim() || null,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message || "Could not create client");
      return;
    }
    setOpen(false);
    router.push(`/app/clients/${res.data.id}`);
    router.refresh();
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        New client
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
                New client
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Master data once — jobs and documents attach here.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2 space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Legal name *</span>
                <Input
                  required
                  value={form.legalName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, legalName: e.target.value }))
                  }
                  placeholder="ABC Trading Pvt Ltd"
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Trade name</span>
                <Input
                  value={form.tradeName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, tradeName: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Entity type</span>
                <Input
                  value={form.entityType}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, entityType: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">PAN</span>
                <Input
                  value={form.pan}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, pan: e.target.value.toUpperCase() }))
                  }
                  placeholder="AAAAA0000A"
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">GSTIN</span>
                <Input
                  value={form.gstin}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      gstin: e.target.value.toUpperCase(),
                    }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Email</span>
                <Input
                  type="email"
                  value={form.primaryEmail}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, primaryEmail: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">Phone</span>
                <Input
                  value={form.primaryPhone}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, primaryPhone: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">City</span>
                <Input
                  value={form.city}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, city: e.target.value }))
                  }
                />
              </label>
              <label className="space-y-1.5 text-sm">
                <span className="text-[var(--muted)]">State</span>
                <Input
                  value={form.state}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, state: e.target.value }))
                  }
                />
              </label>
            </div>

            {error ? (
              <p className="text-sm text-[var(--danger)]">{error}</p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.legalName.trim()}>
                {saving ? "Saving…" : "Create client"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
