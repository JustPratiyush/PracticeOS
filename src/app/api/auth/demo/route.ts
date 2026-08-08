import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
} from "@/lib/auth/session";

const bodySchema = z.object({
  role: z.enum(["PARTNER", "MANAGER", "EMPLOYEE"]).optional().default("MANAGER"),
});

const DEMO_EMAIL: Record<string, string> = {
  PARTNER: "partner@demo.firm",
  MANAGER: "manager@demo.firm",
  EMPLOYEE: "employee@demo.firm",
};

/** One-click demo login for prototype. */
export async function POST(req: Request) {
  try {
    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "VALIDATION",
          message: "Invalid body",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const email = DEMO_EMAIL[parsed.data.role]!;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        {
          error: "SEED_REQUIRED",
          message: "Demo users missing. Run: npx prisma db seed",
        },
        { status: 503 },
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
    console.error("[auth/demo]", e);
    return NextResponse.json(
      {
        error: "INTERNAL",
        message: e instanceof Error ? e.message : "Demo login failed",
      },
      { status: 500 },
    );
  }
}
