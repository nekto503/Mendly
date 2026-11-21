import { NextRequest, NextResponse } from "next/server";

// ============================================================
// Защита форм входа и регистрации:
//  - проверка источника запроса (CSRF: чужой сайт не может отправить форму)
//  - лимит попыток в памяти процесса (перебор пароля и спам регистраций)
//  - определение IP для лимитов
// ============================================================

// IP запроса: в песочнице за прокси адрес приходит в x-forwarded-for
export function clientIpOf(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "local";
  return req.headers.get("x-real-ip") ?? "local";
}

// CSRF: если запрос пришёл с Origin другого сайта — отклоняем.
// Отсутствие Origin (серверные клиенты, curl) не блокируем: форма с сайта всегда его ставит.
export function sameOriginOrBlock(req: NextRequest): NextResponse | null {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  try {
    const host = req.headers.get("host") ?? "";
    if (new URL(origin).host !== host) {
      return NextResponse.json(
        { ok: false, error: "Запрос пришёл с чужого сайта и был отклонён" },
        { status: 403 }
      );
    }
  } catch {
    return NextResponse.json(
      { ok: false, error: "Некорректный источник запроса" },
      { status: 403 }
    );
  }
  return null;
}

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

// Скользящее окно: не больше limit действий за windowMs для ключа
// (например «login:ip:1.2.3.4» или «login:email:user@mail.ru»)
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();

  // Периодическая уборка, чтобы память не росла без предела
  if (buckets.size > 1000) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSec: 0 };
}

// Готовый ответ «слишком много попыток»
export function tooManyAttempts(retryAfterSec: number, kind: "login" | "register"): NextResponse {
  const message =
    kind === "login"
      ? `Слишком много попыток входа — подожди ${retryAfterSec} с и попробуй снова`
      : `Слишком много регистраций подряд — подожди ${retryAfterSec} с`;
  return NextResponse.json(
    { ok: false, error: message },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
  );
}
