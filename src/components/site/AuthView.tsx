"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, NotebookPen } from "lucide-react";
import { toast } from "sonner";
import { TextEffect } from "@/components/core/text-effect";
import { readRememberCookie, writeRememberCookie } from "@/lib/remember";
import type { PublicUser } from "@/components/notebook/types";
import type { SiteView } from "./AppShell";

type Tab = "login" | "register";

type Props = {
  tab: Tab;
  onTabChange: (t: Tab) => void;
  fromNotebook: boolean;
  onAuthed: (user: PublicUser) => void;
  onNavigate: (v: SiteView) => void;
};

// Отдельные страницы входа и регистрации: вход — попасть в свой аккаунт,
// регистрация — создать новый. Единственный способ входа — почта и пароль,
// аккаунт хранится в базе на сервере и следует за тобой между устройствами.
// Если пользователь разрешил куки — форма сама заполняется сохранённым входом.
export default function AuthView({ tab, onTabChange, fromNotebook, onAuthed, onNavigate }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);

  // Смена экрана — чистое состояние, затем предзаполнение из куки согласия
  useEffect(() => {
    setEmail("");
    setPassword("");
    setName("");
    setShowPw(false);
    setError(null);
    const remembered = readRememberCookie();
    if (remembered) {
      setEmail(remembered.email);
      if (remembered.name) setName(remembered.name);
      if (remembered.password) setPassword(remembered.password);
    }
    if (typeof window !== "undefined") {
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
      // Разрешённые куки: запоминаем почту, имя и пароль — форма заполнится сама
      writeRememberCookie({
        email: data.user.email,
        name: data.user.name ?? "",
        password,
      });
      toast.success(tab === "login" ? "С возвращением" : "Аккаунт создан — блокнот уже ждёт");
      onAuthed(data.user);
    } catch {
      setError("Нет связи с сервером — попробуй ещё раз");
    } finally {
      setBusy(false);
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
              почта · пароль
            </p>
          </div>
        </div>

        {/* Правая часть: форма */}
        <div className="relative">
          <div>
            <p className="logo">
              MINDLY
              <span className="logo-dot" aria-hidden="true" />
            </p>

            {fromNotebook && (
              <p className="mt-3 flex items-start gap-2.5 rounded-xl border border-[rgba(219,57,150,0.28)] bg-[rgba(219,57,150,0.07)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[color:rgba(var(--ink-rgb),0.75)]">
                <NotebookPen className="mt-0.5 h-4 w-4 shrink-0 text-[#db3996]" />
                <span>
                  Блокнот открывается после входа: так заметки синхронизируются между телефоном и
                  компьютером и остаются только твоими.
                </span>
              </p>
            )}

            <h3 className={`font-display text-[1.9rem] font-bold leading-tight ${fromNotebook ? "mt-3" : "mt-4"}`}>
              <TextEffect per="char" preset="fade" duration={0.32} stagger={0.6}>
                {isLogin ? "Вход в свой аккаунт" : "Создать свой аккаунт"}
              </TextEffect>
            </h3>
            <p className="mt-1.5 text-sm text-[color:rgba(var(--ink-rgb),0.6)]">
              {isLogin
                ? "Заметки ждут там же, где ты их оставил."
                : "Полминуты — и первое место для мысли готово."}
            </p>

            <form className="mt-4" onSubmit={submitEmail}>
              {tab === "register" && (
                <label className="auth-field">
                  <span>как обращаться</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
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
                  maxLength={254}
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
                    minLength={8}
                    maxLength={128}
                    className="auth-input pr-11"
                    placeholder={tab === "register" ? "Минимум 8 символов" : "Твой пароль"}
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
            <p className="mt-3 text-center text-sm text-[color:rgba(var(--ink-rgb),0.65)]">
              {isLogin ? "У вас нет аккаунта? " : "Уже есть аккаунт? "}
              <button
                type="button"
                className="font-semibold text-[#db3996] underline-offset-4 hover:underline"
                onClick={() => onTabChange(isLogin ? "register" : "login")}
              >
                {isLogin ? "Регистрация" : "Войти"}
              </button>
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="auth-back" onClick={() => onNavigate("home")}>
                <ArrowLeft className="h-4 w-4" /> на главную
              </button>
              <p className="text-right text-xs leading-relaxed text-[color:rgba(var(--ink-rgb),0.5)]">
                Пароли хранятся в виде хешей,<br />заметки — только твои.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
