import { NextRequest, NextResponse } from "next/server";
import {
  authorizeUrl,
  makeState,
  providerConfigured,
  providerOf,
  stateCookieName,
  stateCookieOptions,
} from "@/lib/oauth";

// Старт официального OAuth: GET /api/auth/oauth/google | /api/auth/oauth/github
// Ключи настроены — браузер уводится на официальную страницу входа провайдера.
// Ключей нет — возвращаем JSON с пометкой demo, интерфейс показывает встроенный шаг подтверждения.

export async function GET(req: NextRequest, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: raw } = await ctx.params;
  const provider = providerOf(raw);
  if (!provider) {
    return NextResponse.json({ ok: false, error: "Неизвестный провайдер входа" }, { status: 400 });
  }

  if (!providerConfigured(provider)) {
    return NextResponse.json({
      ok: false,
      demo: true,
      error: "Ключи провайдера не настроены — доступен демо-режим подтверждения",
    });
  }

  const state = makeState();
  const res = new NextResponse(null, {
    status: 302,
    headers: { Location: authorizeUrl(req, provider) },
  });
  res.cookies.set(stateCookieName(provider), state, stateCookieOptions(60 * 10));
  return res;
}
