import { NextRequest, NextResponse } from "next/server";
import {
  callbackError,
  exchangeProfile,
  findOrCreateOAuthUser,
  providerOf,
  stateCookieName,
} from "@/lib/oauth";
import { setSessionCookie } from "@/lib/auth";

// Callback официального OAuth: GET /api/auth/oauth/google/callback | .../github/callback
// Провайдер возвращает пользователя на наш редирект_uri с кодом — меняем код на профиль,
// заводим или находим аккаунт в базе, открываем сессию и отправляем в блокнот.

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: raw } = await ctx.params;
  const provider = providerOf(raw);
  if (!provider) {
    return callbackError("google", "Неизвестный провайдер входа");
  }

  const url = new URL(req.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const expectedState = req.cookies.get(stateCookieName(provider))?.value ?? "";

  if (!code || !state || state !== expectedState) {
    return callbackError(provider, "Подтверждение не прошло проверку безопасности — попробуй ещё раз");
  }

  const profile = await exchangeProfile(req, provider, code);
  if (!profile) {
    return callbackError(provider, "Провайдер не передал почту аккаунта");
  }

  const user = await findOrCreateOAuthUser(provider, profile);
  if (!user) {
    return callbackError(provider, "Сервер не смог открыть сессию");
  }

  const res = new NextResponse(null, {
    status: 302,
    headers: { Location: "/#/notebook" },
  });
  setSessionCookie(res, user.id);
  res.cookies.set(stateCookieName(provider), "", { path: "/", maxAge: 0 });
  return res;
}
