import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { EMAIL_RE, publicUser, seedStarterContent, setSessionCookie, PublicUser } from "@/lib/auth";

// ============================================================
// Официальный OAuth: Google и GitHub.
// Ключи берутся из переменных окружения:
//   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
//   GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET
// Если ключей нет — routes возвращают { demo: true }, и интерфейс
// включает встроенный демо-шаг подтверждения провайдера.
// ============================================================

export type Provider = "google" | "github";

export function providerOf(value: string | undefined | null): Provider | null {
  return value === "google" || value === "github" ? value : null;
}

export function providerConfigured(provider: Provider): boolean {
  if (provider === "google") {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  }
  return Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
}

export function redirectUri(req: NextRequest, provider: Provider): string {
  const origin = process.env.OAUTH_REDIRECT_ORIGIN ?? new URL(req.url).origin;
  return `${origin}/api/auth/oauth/${provider}/callback`;
}

/* ---------- state: короткоживущая подписанная строка ---------- */

export function makeState(): string {
  return randomBytes(16).toString("hex");
}

export function stateCookieName(provider: Provider): string {
  return `mindly_oauth_state_${provider}`;
}

export function stateCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
    secure: process.env.NODE_ENV === "production",
  };
}

/* ---------- адреса официальных эндпоинтов ---------- */

const AUTH_URLS: Record<Provider, (clientId: string, redirect: string, state: string) => string> = {
  google: (clientId, redirect, state) =>
    "https://accounts.google.com/o/oauth2/v2/auth" +
    `?client_id=${encodeURIComponent(clientId)}` +
    `&redirect_uri=${encodeURIComponent(redirect)}` +
    `&response_type=code&scope=${encodeURIComponent("openid email profile")}` +
    `&state=${encodeURIComponent(state)}&prompt=select_account`,
  github: (clientId, redirect, state) =>
    "https://github.com/login/oauth/authorize" +
    `?client_id=${encodeURIComponent(clientId)}` +
    `&redirect_uri=${encodeURIComponent(redirect)}` +
    `&scope=${encodeURIComponent("read:user user:email")}` +
    `&state=${encodeURIComponent(state)}`,
};

export function authorizeUrl(req: NextRequest, provider: Provider): string {
  const clientId =
    provider === "google" ? process.env.GOOGLE_CLIENT_ID! : process.env.GITHUB_CLIENT_ID!;
  return AUTH_URLS[provider](clientId, redirectUri(req, provider), makeState());
}

/* ---------- обмен кода на профиль пользователя ---------- */

type Profile = { email: string; name: string | null };

export async function exchangeProfile(
  req: NextRequest,
  provider: Provider,
  code: string
): Promise<Profile | null> {
  try {
    if (provider === "google") {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID ?? "",
          client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
          redirect_uri: redirectUri(req, provider),
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) return null;
      const token = (await tokenRes.json()) as { access_token?: string };
      if (!token.access_token) return null;
      const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${token.access_token}` },
      });
      if (!infoRes.ok) return null;
      const info = (await infoRes.json()) as { email?: string; name?: string };
      if (!info.email || !EMAIL_RE.test(info.email)) return null;
      return { email: info.email, name: info.name?.trim() || null };
    }

    // github
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        code,
        client_id: process.env.GITHUB_CLIENT_ID ?? "",
        client_secret: process.env.GITHUB_CLIENT_SECRET ?? "",
        redirect_uri: redirectUri(req, provider),
      }),
    });
    if (!tokenRes.ok) return null;
    const token = (await tokenRes.json()) as { access_token?: string };
    if (!token.access_token) return null;
    const headers = {
      Authorization: `Bearer ${token.access_token}`,
      Accept: "application/vnd.github+json",
    };
    const userRes = await fetch("https://api.github.com/user", { headers });
    if (!userRes.ok) return null;
    const user = (await userRes.json()) as { login?: string; name?: string; email?: string | null };
    let email = user.email ?? "";
    if (!email) {
      const mailRes = await fetch("https://api.github.com/user/emails", { headers });
      if (mailRes.ok) {
        const mails = (await mailRes.json()) as { email: string; primary: boolean; verified: boolean }[];
        email = mails.find((m) => m.primary && m.verified)?.email ?? mails[0]?.email ?? "";
      }
    }
    if (!email || !EMAIL_RE.test(email)) return null;
    return { email, name: user.name?.trim() || user.login || null };
  } catch {
    return null;
  }
}

/* ---------- найти или создать аккаунт по данным провайдера ---------- */

export async function findOrCreateOAuthUser(
  provider: Provider,
  profile: Profile
): Promise<PublicUser | null> {
  let user = await db.user.findUnique({ where: { email: profile.email } });
  if (!user) {
    user = await db.user.create({
      data: { email: profile.email, name: profile.name, provider, passwordHash: null },
    });
    await seedStarterContent(user.id);
  }
  return publicUser(user);
}

/* ---------- ответ ошибки callback: редирект на страницу входа с сообщением ---------- */

export function callbackError(provider: Provider, message: string): NextResponse {
  const location = `/#/auth/login?oauth=${provider}&error=${encodeURIComponent(message)}`;
  return new NextResponse(null, {
    status: 302,
    headers: { Location: location },
  });
}
