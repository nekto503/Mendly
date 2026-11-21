"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { TextEffect } from "@/components/core/text-effect";
import type { PublicUser } from "@/components/notebook/types";
import type { SiteView } from "./AppShell";

type Tab = "login" | "register";
type Provider = "google" | "github";

// Логотипы провайдеров — официальные формы, встроенные в строку
function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.3c1.62 0 3.06.56 4.2 1.66l3.14-3.14C17.46 2.1 14.96 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.3 12 5.3z"
      />
      <path
        fill="#4285F4"
        d="M23.5 12.27c0-.79-.07-1.55-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.58l3.58 2.77c2.09-1.93 3.85-4.77 3.85-8.59z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09A6.7 6.7 0 0 1 5.48 12c0-.73.13-1.43.36-2.09L2.18 7.07A11.5 11.5 0 0 0 .99 12c0 1.85.44 3.6 1.22 5.14l3.63-3.05z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.48-2.7c-.96.66-2.2 1.05-3.8 1.05-2.86 0-5.29-1.93-6.16-4.53l-3.66 2.84C3.99 20.53 7.7 23 12 23z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden="true">
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 2.87-.39c.97 0 1.95.13 2.87.39 2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.73.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.35.77 1.05.77 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.67.8.56A11.52 11.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

const PROVIDER_NAME: Record<Provider, string> = { google: "Google", github: "GitHub" };

type Props = {
  tab: Tab;
  onTabChange: (t: Tab) => void;
  fromNotebook: boolean;
  onAuthed: (user: PublicUser) => void;
  onNavigate: (v: SiteView) => void;
};

// Отдельные страницы входа и регистрации: вход — попасть в свой аккаунт,
// регистрация — создать новый. Провайдеры Google и GitHub работают через
// официальный OAuth; если ключи не настроены, включается демо-подтверждение.
export default function AuthView({ tab, onTabChange, fromNotebook, onAuthed, onNavigate }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Демо-шаг провайдера (включается, если у провайдера нет настроенных ключей)
  const [provider, setProvider] = useState<Provider | null>(null);
  const [pEmail, setPEmail] = useState("");
  const [pName, setPName] = useState("");
  const [pBusy, setPBusy] = useState(false);
  const [pError, setPError] = useState<string | null>(null);

  // Ошибка официального OAuth, вернувшего пользователя с message в хэше
  const [oauthError, setOauthError] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const m = window.location.hash.match(/[?&]error=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  });

  const emailRef = useRef<HTMLInputElement>(null);

  // Смена экрана — чистое состояние формы и возврат к началу карточки
  useEffect(() => {
    setEmail("");
    setPassword("");
    setName("");
    setShowPw(false);
    setError(null);
    setProvider(null);
    setPEmail("");
    setPName("");
    setPError(null);
    setOauthError(null);
    if (typeof window !== "undefined") {
      if (/[?&]error=/.test(window.location.hash)) {
        window.location.replace(window.location.hash.split("?")[0]);
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    const t = window.setTimeout(() => emailRef.current?.focus(), 120);
    return () => window.clearTimeout(t);
  }, [tab]);

  const submitEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${tab}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; user?: PublicUser };
      if (!res.ok || !data.ok || !data.user) {
        setError(data.error ?? "Что-то пошло не так — попробуй ещё раз");
        return;
      }
      toast.success(tab === "login" ? "С возвращением" : "Аккаунт создан — блокнот уже ждёт");
      onAuthed(data.user);
    } catch {
      setError("Нет связи с сервером — попробуй ещё раз");
    } finally {
      setBusy(false);
    }
  };

  // Кнопка провайдера: сначала пробуем официальный OAuth (редирект на его страницу),
  // при отсутствии ключей показываем встроенный демо-шаг подтверждения
  const startProvider = async (p: Provider) => {
    setPError(null);
    try {
      const res = await fetch(`/api/auth/oauth/${p}`, { redirect: "manual" });
      if (res.type === "opaqueredirect" || (res.status >= 300 && res.status < 400)) {
        window.location.href = `/api/auth/oauth/${p}`;
        return;
      }
      const data = (await res.json()) as { demo?: boolean; error?: string };
      if (data?.demo) {
        setProvider(p);
        setPEmail("");
        setPName("");
        return;
      }
      if (data?.error) toast.error(data.error);
      setProvider(p);
    } catch {
      setProvider(p);
    }
  };

  const submitProvider = async (e: FormEvent) => {
    e.preventDefault();
    if (!provider || pBusy) return;
    setPError(null);
    setPBusy(true);
    try {
      const res = await fetch("/api/auth/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, email: pEmail, name: pName }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; user?: PublicUser };
      if (!res.ok || !data.ok || !data.user) {
        setPError(data.error ?? "Провайдер не смог подтвердить аккаунт");
        return;
      }
      toast.success(`Вход через ${PROVIDER_NAME[provider]} выполнен`);
      onAuthed(data.user);
    } catch {
      setPError("Нет связи с сервером — попробуй ещё раз");
    } finally {
      setPBusy(false);
    }
  };

  const isLogin = tab === "login";

  return (
    <section
      className="auth-page"
      aria-label={isLogin ? "Вход в MINDLY" : "Регистрация MINDLY"}
    >
      <div className="auth-page-glow" aria-hidden="true" />
      <div className="auth-card">
        {/* Левая панель с фото — только на десктопе */}
        <div className="auth-side relative hidden md:block" aria-hidden="true">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url(/photos/pink-wall.jpg)" }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,21,28,0.92)] via-[rgba(4,21,28,0.3)] to-[rgba(4,21,28,0.12)]" />
          <div className="absolute inset-x-0 bottom-0 p-8">
            <p className="font-display text-2xl italic text-paper">место для твоих мыслей</p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.3em] text-white/50">
              почта · google · github
            </p>
          </div>
        </div>

        {/* Правая часть: форма */}
        <div className="relative p-7 sm:p-10">
          {provider ? (
            /* ---------- Демо-подтверждение провайдера ---------- */
            <div>
              <button
                type="button"
                className="auth-back"
                onClick={() => {
                  setProvider(null);
                  setPError(null);
                }}
              >
                <ArrowLeft className="h-4 w-4" /> назад
              </button>
              <div className="mt-5 flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[color:rgba(var(--ink-rgb),0.14)] bg-white">
                  {provider === "google" ? <GoogleMark /> : <GitHubMark />}
                </span>
                <div>
                  <h3 className="font-display text-2xl font-bold">Вход через {PROVIDER_NAME[provider]}</h3>
                  <p className="mt-0.5 text-sm text-[color:rgba(var(--ink-rgb),0.6)]">
                    Подтверди аккаунт провайдера
                  </p>
                </div>
              </div>
              <p className="mt-4 rounded-xl border border-[color:rgba(var(--ink-rgb),0.1)] bg-[rgba(5,147,198,0.06)] px-4 py-3 text-xs leading-relaxed text-[color:rgba(var(--ink-rgb),0.65)]">
                Демо-режим: ключи {PROVIDER_NAME[provider]} не настроены в этом окружении. Добавь
                GOOGLE_CLIENT_ID и GITHUB_CLIENT_ID — и кнопка начнёт уводить на официальную
                страницу входа провайдера.
              </p>
              <form className="mt-5 flex flex-col gap-4" onSubmit={submitProvider}>
                <label className="auth-field">
                  <span>почта аккаунта</span>
                  <input
                    ref={emailRef}
                    type="email"
                    required
                    className="auth-input"
                    placeholder="Введите почту"
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                  />
                </label>
                <label className="auth-field">
                  <span>имя (необязательно)</span>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="Как к тебе обращаться"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                  />
                </label>
                {pError && <p className="text-sm font-medium text-[#c22e63]">{pError}</p>}
                <button type="submit" className="btn btn-flame mt-1 w-full" disabled={pBusy}>
                  {pBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : `Продолжить как ${pEmail || "…"}`}
                </button>
              </form>
            </div>
          ) : (
            /* ---------- Экран входа или регистрации ---------- */
            <div>
              <p className="logo">
                MINDLY
                <span className="logo-dot" aria-hidden="true" />
              </p>

              {fromNotebook && (
                <p className="mt-5 flex items-start gap-2.5 rounded-xl border border-[rgba(219,57,150,0.28)] bg-[rgba(219,57,150,0.07)] px-4 py-3 text-[13px] leading-relaxed text-[color:rgba(var(--ink-rgb),0.75)]">
                  <NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-[#db3996]" />
                  <span>
                    Блокнот открывается после входа: так заметки синхронизируются между телефоном и
                    компьютером и остаются только твоими.
                  </span>
                </p>
              )}

              <h3
                className={`font-display text-[2rem] font-bold leading-tight ${
                  fromNotebook ? "mt-4" : "mt-5"
                }`}
              >
                <TextEffect per="char" preset="fade" duration={0.32} stagger={0.6}>
                  {isLogin ? "Вход в свой аккаунт" : "Создать свой аккаунт"}
                </TextEffect>
              </h3>
              <p className="mt-2 text-sm text-[color:rgba(var(--ink-rgb),0.6)]">
                {isLogin
                  ? "Заметки ждут там же, где ты их оставил."
                  : "Полминуты — и первое место для мысли готово."}
              </p>

              {oauthError && (
                <p className="mt-4 rounded-xl border border-[rgba(219,57,150,0.3)] bg-[rgba(219,57,150,0.07)] px-4 py-3 text-[13px] leading-relaxed text-[color:rgba(var(--ink-rgb),0.75)]">
                  {oauthError}
                </p>
              )}

              <form className="mt-6 flex flex-col gap-4" onSubmit={submitEmail}>
                {tab === "register" && (
                  <label className="auth-field">
                    <span>как обращаться</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      className="auth-input"
                      placeholder="Как к тебе обращаться"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                )}
                <label className="auth-field">
                  <span>почта</span>
                  <input
                    ref={emailRef}
                    type="email"
                    required
                    className="auth-input"
                    placeholder="Введите почту"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label className="auth-field">
                  <span>пароль</span>
                  <div className="relative">
                    <input
                      type={showPw ? "text" : "password"}
                      required
                      minLength={6}
                      className="auth-input pr-11"
                      placeholder={tab === "register" ? "Минимум 6 символов" : "Твой пароль"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[color:rgba(var(--ink-rgb),0.45)] hover:text-ink"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? "Скрыть пароль" : "Показать пароль"}
                    >
                      {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                    </button>
                  </div>
                </label>
                {error && <p className="text-sm font-medium text-[#c22e63]">{error}</p>}
                <button type="submit" className="btn btn-flame w-full" disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : isLogin ? "Войти" : "Создать аккаунт"}
                </button>
              </form>

              {/* Перекрёстные ссылки между экранами — сразу под главной кнопкой */}
              <p className="mt-4 text-center text-sm text-[color:rgba(var(--ink-rgb),0.65)]">
                {isLogin ? "У вас нет аккаунта? " : "Уже есть аккаунт? "}
                <button
                  type="button"
                  className="font-semibold text-[#db3996] underline-offset-4 hover:underline"
                  onClick={() => onTabChange(isLogin ? "register" : "login")}
                >
                  {isLogin ? "Регистрация" : "Войти"}
                </button>
              </p>

              <div className="auth-divider mt-9" aria-hidden="true">
                <span>или продолжить через</span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="auth-provider"
                  onClick={() => startProvider("google")}
                >
                  <GoogleMark /> Google
                </button>
                <button
                  type="button"
                  className="auth-provider"
                  onClick={() => startProvider("github")}
                >
                  <GitHubMark /> GitHub
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
                <button type="button" className="auth-back" onClick={() => onNavigate("home")}>
                  <ArrowLeft className="h-4 w-4" /> на главную
                </button>
                <p className="text-right text-xs leading-relaxed text-[color:rgba(var(--ink-rgb),0.5)]">
                  Пароли хранятся в виде хешей,<br />заметки — только твои.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
