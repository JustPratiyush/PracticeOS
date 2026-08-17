import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/auth/session";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "VALIDATION",
          message: "Invalid login body",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });
    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "INVALID_CREDENTIALS", message: "Invalid email or password" },
        { status: 401 },
      );
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { error: "INVALID_CREDENTIALS", message: "Invalid email or password" },
        { status: 401 },
      );
    }

    const { raw, expiresAt } = await createSessionToken(user.id);
    const res = NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });
    res.cookies.set(SESSION_COOKIE, raw, sessionCookieOptions(expiresAt));
    return res;
  } catch (e) {
    console.error("[auth/login]", e);
    const message =
      e instanceof Error &&
      (e.message.includes("DATABASE_URL") ||
        e.message.includes("SESSION_SECRET"))
        ? "Server is misconfigured. Contact your administrator."
        : e instanceof Error
          ? e.message
          : "Login failed";
    return NextResponse.json({ error: "INTERNAL", message }, { status: 500 });
  }
}
