import { NextResponse } from "next/server";

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function jsonError(
  status: number,
  error: string,
  message: string,
  details?: unknown,
) {
  return NextResponse.json(
    { error, message, ...(details !== undefined ? { details } : {}) },
    { status },
  );
}

export function getPagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);
  const rawSize = Number(searchParams.get("pageSize") || "25") || 25;
  const pageSize = Math.min(100, Math.max(1, rawSize));
  return { page, pageSize, skip: (page - 1) * pageSize };
}
