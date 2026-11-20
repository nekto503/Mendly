import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// ============================================================
// Авторизация MINDLY: сессии в подписанной cookie (HMAC-SHA256),
// пароли — scrypt (встроенный crypto, без внешних зависимостей).
// ============================================================

const SECRET = process.env.AUTH_SECRET ?? "mindly-local-secret-2025-change-me";
export const SESSION_COOKIE = "mindly_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 дней

/* ---------- пароли ---------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

/* ---------- токен сессии: header.payload.signature ---------- */

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function signPayload(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function createToken(userId: string): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(
    JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + MAX_AGE })
  );
  return `${header}.${body}.${signPayload(`${header}.${body}`)}`;
}

export function verifyToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  const expected = signPayload(`${header}.${body}`);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as {
      uid?: string;
      exp?: number;
    };
    if (!payload.uid || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload.uid;
  } catch {
    return null;
  }
}

/* ---------- cookie-помощники ---------- */

export function setSessionCookie(res: NextResponse, userId: string) {
  res.cookies.set(SESSION_COOKIE, createToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/* ---------- текущий пользователь ---------- */

export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
  provider: string;
};

export function publicUser(u: { id: string; email: string; name: string | null; provider: string }): PublicUser {
  return { id: u.id, email: u.email, name: u.name, provider: u.provider };
}

// Достаём пользователя из cookie запроса; null — если сессии нет
export async function getAuthUser(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const uid = verifyToken(token);
  if (!uid) return null;
  const user = await db.user.findUnique({ where: { id: uid } });
  if (!user) return null;
  return user;
}

/* ---------- валидация и стартовый набор заметок ---------- */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Стартовый контент нового аккаунта: папка и три заметки-проводника
export async function seedStarterContent(userId: string) {
  const folder = await db.folder.create({
    data: { name: "Личное", userId },
  });

  const welcome = [
    "# Добро пожаловать в MINDLY",
    "",
    "Это твой блокнот в браузере. Здесь живут заметки — и **с телефоном**, и **с компьютером** они открываются одинаково.",
    "",
    "## Что попробовать прямо сейчас",
    "",
    "- [ ] Открой заметку [[Идеи]] — это внутренняя ссылка",
    "- [ ] Нажми Ctrl+K — командная палитра и поиск",
    "- [ ] Посмотри граф связей: вкладка «Граф» сверху",
    "- [ ] Экспортируй заметку в PDF — кнопка в панели редактора",
    "",
    "## Шпаргалка по markdown",
    "",
    "| Синтаксис | Что получится |",
    "| --- | --- |",
    "| **текст** | жирный |",
    "| *текст* | курсив |",
    "| - пункт | список |",
    "| #метка | тег |",
    "",
    "> Совет: ссылка на репозиторий github.com/zai-org/GLM-4.5 становится живой карточкой.",
    "",
    "#инструкция #старт",
  ].join("\n");

  const ideas = [
    "# Идеи",
    "",
    "- Приложение для утренних страниц — три абзаца до кофе",
    "- Список книг, которые «когда-нибудь» — начать сегодня",
    "- Связать заметки о проектах через [[]] и посмотреть на граф",
    "",
    "#идеи",
  ].join("\n");

  const todo = [
    "# Список дел",
    "",
    "- [x] Создать аккаунт в MINDLY",
    "- [ ] Записать первую мысль",
    "- [ ] Открыть блокнот с телефона — всё уже здесь",
    "",
    "#планы",
  ].join("\n");

  await db.note.createMany({
    data: [
      {
        title: "Добро пожаловать в MINDLY",
        content: welcome,
        userId,
        folderId: folder.id,
        starred: true,
      },
      { title: "Идеи", content: ideas, userId, folderId: folder.id },
      { title: "Список дел", content: todo, userId, folderId: folder.id },
    ],
  });

  return folder;
}
