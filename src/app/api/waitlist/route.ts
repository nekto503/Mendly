import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

// Отключаем кеширование ответа, чтобы счётчик и статусы всегда были актуальными
export const dynamic = "force-dynamic";

// Регулярное выражение для проверки email-адреса
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// POST /api/waitlist — сохранение заявки на ранний доступ MINDLY
export async function POST(request: Request) {
  try {
    // Читаем JSON-тело запроса; при некорректном JSON считаем тело пустым
    const body: unknown = await request.json().catch(() => null);

    // Достаём email только если он пришёл строкой
    const rawEmail =
      typeof body === "object" && body !== null && "email" in body
        ? (body as { email?: unknown }).email
        : "";

    // Убираем пробелы по краям
    const email = typeof rawEmail === "string" ? rawEmail.trim() : "";

    // Валидация адреса: при опечатке возвращаем 400
    if (!EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Проверь адрес — похоже, опечатка" },
        { status: 400 }
      );
    }

    // Пробуем сохранить заявку в базу данных
    await db.waitlistEntry.create({ data: { email } });

    // Новая заявка успешно сохранена
    return NextResponse.json({ ok: true, already: false });
  } catch (e) {
    // Нарушение уникальности email — заявка уже была отправлена ранее
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      return NextResponse.json({ ok: true, already: true });
    }

    // Прочие ошибки — не смогли сохранить заявку
    return NextResponse.json(
      { ok: false, error: "Сервер не смог сохранить заявку — попробуй ещё раз" },
      { status: 500 }
    );
  }
}

// GET /api/waitlist — количество заявок в листе ожидания
export async function GET() {
  try {
    const count = await db.waitlistEntry.count();
    return NextResponse.json({ count });
  } catch {
    // База недоступна — отдаём ошибку сервера
    return NextResponse.json(
      { ok: false, error: "Не удалось получить счётчик заявок — попробуй позже" },
      { status: 500 }
    );
  }
}
