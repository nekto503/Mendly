import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  EMAIL_RE,
  hashPassword,
  publicUser,
  seedStarterContent,
  setSessionCookie,
} from "@/lib/auth";

// Регистрация по почте: создаём аккаунт, стартовые заметки и сессию
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string; name?: string };
    const email = (body.email ?? "").trim();
    const password = body.password ?? "";
    const name = (body.name ?? "").trim();

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ ok: false, error: "Проверь адрес — похоже, опечатка" }, { status: 400 });
    }
    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Напиши, как к тебе обращаться — хотя бы два символа" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Пароль нужен длиннее — минимум 6 символов" },
        { status: 400 }
      );
    }

    const exists = await db.user.findUnique({ where: { email } });
    if (exists) {
      return NextResponse.json(
        { ok: false, error: "Такая почта уже зарегистрирована — попробуй войти" },
        { status: 409 }
      );
    }

    const user = await db.user.create({
      data: {
        email,
        name: name || null,
        passwordHash: hashPassword(password),
        provider: "email",
      },
    });

    await seedStarterContent(user.id);

    const res = NextResponse.json({ ok: true, user: publicUser(user) });
    setSessionCookie(res, user.id);
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Сервер не смог создать аккаунт — попробуй ещё раз" },
      { status: 500 }
    );
  }
}
