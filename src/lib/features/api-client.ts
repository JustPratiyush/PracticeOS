/** Thin client fetch helpers — soft-fail so UI can show demo fallbacks. */

export type ApiResult<T> =
  | { ok: true; data: T; source: "api" }
  | { ok: false; status: number; error: string; message: string };

export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (body as { error?: string }).error ?? "ERROR",
        message: (body as { message?: string }).message ?? res.statusText,
      };
    }
    return { ok: true, data: body as T, source: "api" };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "NETWORK",
      message: "Could not reach API",
    };
  }
}

export async function apiSend<T>(
  path: string,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (data as { error?: string }).error ?? "ERROR",
        message: (data as { message?: string }).message ?? res.statusText,
      };
    }
    return { ok: true, data: data as T, source: "api" };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "NETWORK",
      message: "Could not reach API",
    };
  }
}

export async function apiUpload<T>(
  path: string,
  form: FormData,
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (data as { error?: string }).error ?? "ERROR",
        message: (data as { message?: string }).message ?? res.statusText,
      };
    }
    return { ok: true, data: data as T, source: "api" };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "NETWORK",
      message: "Could not reach API",
    };
  }
}

export function formatDate(value?: string | Date | null): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function isOverdue(
  dueDate?: string | Date | null,
  status?: string,
): boolean {
  if (!dueDate) return false;
  if (
    status === "COMPLETED" ||
    status === "DELIVERED" ||
    status === "CANCELLED"
  ) {
    return false;
  }
  const d = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return d < today;
}
