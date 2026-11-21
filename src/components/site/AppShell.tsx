"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { toast } from "sonner";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { lenisHolder } from "@/lib/scroll";
import Preloader from "@/components/mindly/Preloader";
import InkCursor from "./InkCursor";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import AuthView from "./AuthView";
import CookieConsent from "./CookieConsent";
import HomeView from "./HomeView";
import FeaturesView from "./FeaturesView";
import NotebookApp from "@/components/notebook/NotebookApp";
import { fetchMe } from "@/components/notebook/api";
import { clearRememberCookie } from "@/lib/remember";
import type { PublicUser } from "@/components/notebook/types";

export type SiteView = "home" | "features" | "notebook" | "auth";

const HASHES: Record<SiteView, string> = {
  home: "#/",
  features: "#/features",
  notebook: "#/notebook",
  auth: "#/auth/login",
};

function viewFromHash(): SiteView {
  if (typeof window === "undefined") return "home";
  const h = window.location.hash;
  if (h.startsWith("#/features")) return "features";
  if (h.startsWith("#/notebook")) return "notebook";
  if (h.startsWith("#/auth")) return "auth";
  return "home";
}

// Экран входа и регистрации — отдельные адреса: #/auth/login и #/auth/register
function authModeFromHash(): "login" | "register" {
  if (typeof window === "undefined") return "login";
  return window.location.hash.startsWith("#/auth/register") ? "register" : "login";
}

// Корневой оркестратор: вкладки продукта на единственном маршруте «/»,
// Lenis ↔ ScrollTrigger, прелоадер, курсор «перо и чернила», сессия.
// Блокнот без аккаунта показывает страницу входа — редирект выводится из состояния,
// поэтому после входа пользователь сразу попадает в блокнот без лишних переходов.
export default function AppShell() {
  const [view, setView] = useState<SiteView>("home");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [ready, setReady] = useState(false);
  // Маркетинговые вью держатся смонтированными: GSAP и SplitText мутируют их DOM,
  // поэтому размонтирование вкладок опасно — переключаем видимостью
  const [featuresMounted, setFeaturesMounted] = useState(false);
  const homeWrapRef = useRef<HTMLDivElement>(null);
  const featuresWrapRef = useRef<HTMLDivElement>(null);
  const authWrapRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<PublicUser | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const setHashView = useCallback((to: SiteView) => {
    if (to === viewFromHash()) {
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    window.location.hash = HASHES[to];
  }, []);

  const navigate = useCallback(
    (to: SiteView) => {
      // Блокнот требует аккаунта: без сессии хэш остаётся «#/notebook»,
      // а вид выводом ниже превращается в страницу входа
      if (to === "notebook" && !userRef.current) {
        setHashView("notebook");
        return;
      }
      setHashView(to);
    },
    [setHashView]
  );

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* даже при сбое сети cookie истечёт сама */
    }
    clearRememberCookie(); // кука «запомнить меня» чистится вместе с сессией
    setUser(null);
    toast.success("Вы вышли из аккаунта — мысли остались на месте");
  }, []);

  // «Войти» и «Регистрация» в шапке и подвале: отдельные адреса для входа и создания аккаунта
  const openAuth = useCallback((tab: "login" | "register") => {
    const target = tab === "register" ? "#/auth/register" : "#/auth/login";
    if (viewFromHash() === "auth" && authModeFromHash() === tab) {
      setAuthTab(tab);
      return;
    }
    window.location.hash = target;
  }, []);

  /* ---------- сессия ---------- */
  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => {})
      .finally(() => setSessionReady(true));
  }, []);

  /* ---------- hash-роутинг вкладок ---------- */
  useEffect(() => {
    // Первый синхронизирующий кадр — в следующем тике, без каскада рендеров
    const raf = requestAnimationFrame(() => {
      setView(viewFromHash());
      setAuthTab(authModeFromHash());
    });
    const onHash = () => {
      setView(viewFromHash());
      setAuthTab(authModeFromHash());
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  /* ---------- Lenis, якоря ---------- */
  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    let raf: ((time: number) => void) | null = null;
    if (!reduced) {
      // Обязательная связка: инерционный Lenis живёт в тикере GSAP и питает ScrollTrigger
      lenis = new Lenis({ lerp: 0.1 });
      lenisHolder.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      raf = (time) => lenis?.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      lenis.stop(); // на время прелоадера скролл заблокирован
    }

    // Ссылки-вкладки «#/…» переключают вид, обычные якоря — плавный скролл
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      const tabLink = el?.closest?.("a[href^='#/']") as HTMLAnchorElement | null;
      if (tabLink) {
        e.preventDefault();
        navigate(viewFromHash());
        return;
      }
      const anchor = el?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
      if (!anchor) return;
      const hash = anchor.getAttribute("href") ?? "";
      const target = hash.length > 1 ? document.querySelector(hash) : null;
      if (!target) return;
      e.preventDefault();
      if (lenis) {
        lenis.scrollTo(target as HTMLElement, { duration: 1.5 });
      } else {
        target.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      }
    };
    document.addEventListener("click", onClick);

    // Пересчёт триггеров после загрузки шрифтов и окна
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh);
    window.addEventListener("load", refresh);

    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("load", refresh);
      if (lenis && raf) {
        gsap.ticker.remove(raf);
        lenis.destroy();
        lenisHolder.current = null;
      }
    };
  }, [navigate]);

  /* ---------- доступ к вкладкам: блокнот требует аккаунта ---------- */
  // Блокнот без сессии превращается в страницу входа; вошедшему страница входа не нужна
  const gatedToNotebook = view === "notebook" && sessionReady && !user;
  const gatedFromAuth = view === "auth" && sessionReady && user !== null;
  const effectiveView: SiteView = gatedToNotebook ? "auth" : gatedFromAuth ? "home" : view;

  /* ---------- реакция на смену вкладки ---------- */
  useEffect(() => {
    const isNotebook = effectiveView === "notebook";
    window.scrollTo(0, 0);
    document.documentElement.classList.toggle("nb-lock", isNotebook);
    if (isNotebook) {
      lenisHolder.current?.stop(); // блокнот скроллится сам, окно — нет
    } else {
      lenisHolder.current?.start();
    }
    // Запоминаем, что вкладку «Возможности» уже открывали — после этого она живёт скрытой
    if (effectiveView === "features") {
      const raf = requestAnimationFrame(() => setFeaturesMounted(true));
      return () => cancelAnimationFrame(raf);
    }
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 90);
    return () => window.clearTimeout(t);
  }, [effectiveView]);

  // Пересчёт после монтирования «Возможностей» и переключении видимости вью
  useEffect(() => {
    if (!featuresMounted) return;
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(t);
  }, [featuresMounted, effectiveView]);

  // Скрытым вью глушим триггеры, показанным — включаем (пины и скрабы не живут в display:none)
  useEffect(() => {
    const homeWrap = homeWrapRef.current;
    const featuresWrap = featuresWrapRef.current;
    const control = (wrap: HTMLElement | null, show: boolean) => {
      if (!wrap) return;
      ScrollTrigger.getAll().forEach((st) => {
        if (st.trigger && wrap.contains(st.trigger)) {
          if (show) st.enable();
          else st.disable();
        }
      });
    };
    control(homeWrap, effectiveView === "home");
    control(featuresWrap, effectiveView === "features");
  }, [effectiveView, featuresMounted]);

  // Мягкое проявление вкладки при каждом переключении: перезапускаем CSS-анимацию
  useEffect(() => {
    const wrap =
      effectiveView === "home"
        ? homeWrapRef.current
        : effectiveView === "features"
          ? featuresWrapRef.current
          : effectiveView === "auth"
            ? authWrapRef.current
            : null;
    if (!wrap) return;
    wrap.classList.remove("view-shell");
    // принудительный reflow — чтобы анимация переигралась
    void wrap.offsetWidth;
    wrap.classList.add("view-shell");
  }, [effectiveView, featuresMounted]);

  // Отпускаем скролл, когда прелоадер уходит
  useEffect(() => {
    if (ready) lenisHolder.current?.start();
  }, [ready]);

  const isNotebook = effectiveView === "notebook";
  // Экраны входа и регистрации — отдельные полноэкранные окна: без шапки и подвала
  const isAuth = effectiveView === "auth";

  // После успешного входа вид пересчитается сам: если хэш «#/notebook» — сразу блокнот.
  // Если пользователь входил со страницы входа/регистрации — провожаем его в блокнот
  const handleAuthed = useCallback((u: PublicUser) => {
    setUser(u);
    if (window.location.hash.startsWith("#/auth")) {
      window.location.hash = "#/notebook";
    }
  }, []);

  // Смена экрана вход/регистрация из самой формы — через отдельный адрес
  const switchAuthTab = useCallback(
    (tab: "login" | "register") => {
      openAuth(tab);
    },
    [openAuth]
  );

  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="noise" aria-hidden="true" />
      {!isNotebook && !isAuth && (
        <SiteHeader
          view={effectiveView}
          onNav={navigate}
          user={user}
          onOpenAuth={openAuth}
          onLogout={logout}
        />
      )}
      <Preloader onDone={() => setReady(true)} />
      {/* Разрешение на куки: показывается один раз при заходе, снизу экрана */}
      <CookieConsent />
      {/* В дневнике курсор обычный: перо живёт только на сайте */}
      {!isNotebook && <InkCursor />}
      {/* Блочный контейнер; пины ScrollTrigger не должны жить во flex-обёртке.
          Маркетинговые вью не размонтируются — GSAP мутирует их DOM, вкладки переключаются видимостью */}
      <main className="flex-1">
        <div
          ref={homeWrapRef}
          className={effectiveView === "home" ? "" : "hidden"}
          inert={effectiveView === "home" ? undefined : true}
        >
          <HomeView
            start={ready}
            user={user}
            onNavigate={navigate}
            onOpenAuth={openAuth}
          />
        </div>
        {featuresMounted && (
          <div
            ref={featuresWrapRef}
            className={effectiveView === "features" ? "" : "hidden"}
            inert={effectiveView === "features" ? undefined : true}
          >
            <FeaturesView />
          </div>
        )}
        {effectiveView === "auth" && !user && (
          <div ref={authWrapRef}>
            <AuthView
              tab={authTab}
              onTabChange={switchAuthTab}
              fromNotebook={gatedToNotebook}
              onAuthed={handleAuthed}
              onNavigate={navigate}
            />
          </div>
        )}
        {effectiveView === "notebook" && user && <NotebookApp user={user} onLogout={logout} />}
      </main>
      {!isNotebook && !isAuth && <SiteFooter onNav={navigate} onOpenAuth={openAuth} user={user} />}
    </div>
  );
}
