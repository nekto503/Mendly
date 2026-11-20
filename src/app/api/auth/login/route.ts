import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { publicUser, setSessionCookie, verifyPassword } from "@/lib/auth";

// Вход по почте и паролю
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = (body.email ?? "").trim();
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json({ ok: false, error: "Нужны почта и пароль" }, { status: 400 });
    }

    const user = await db.user.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ ok: false, error: "Неверная почта или пароль" }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true, user: publicUser(user) });
    setSessionCookie(res, user.id);
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: "Сервер не смог выполнить вход — попробуй ещё раз" }, { status: 500 });
  }
}
