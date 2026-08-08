"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiUpload } from "@/lib/features/api-client";

export function DocumentUpload({
  clientId,
  jobId,
  onUploaded,
}: {
  clientId: string;
  jobId?: string | null;
  onUploaded?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    const form = new FormData();
    form.set("file", file);
    form.set("clientId", clientId);
    if (jobId) form.set("jobId", jobId);
    form.set("title", file.name);

    const res = await apiUpload(`/api/documents`, form);
    setBusy(false);
    if (!res.ok) {
      setError(res.message || "Upload failed — is the API seeded?");
      return;
    }
    setMessage(`Uploaded ${file.name}`);
    onUploaded?.();
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.txt,.csv"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Upload className="h-4 w-4" />
        )}
        {busy ? "Uploading…" : "Upload document"}
      </Button>
      {message ? (
        <p className="text-xs text-[var(--success)]">{message}</p>
      ) : null}
      {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
