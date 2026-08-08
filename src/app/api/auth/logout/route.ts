import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  destroySessionToken,
  sessionCookieOptions,
} from "@/lib/auth/session";

export async function POST() {
  try {
    const jar = await cookies();
    const raw = jar.get(SESSION_COOKIE)?.value;
    await destroySessionToken(raw);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(new Date(0)));
    return res;
  } catch (e) {
    console.error("[auth/logout]", e);
    return NextResponse.json({ ok: true });
  }
}
