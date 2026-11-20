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
import AuthModal from "./AuthModal";
import HomeView from "./HomeView";
import FeaturesView from "./FeaturesView";
import NotebookApp from "@/components/notebook/NotebookApp";
import { fetchMe } from "@/components/notebook/api";
import type { PublicUser } from "@/components/notebook/types";

export type SiteView = "home" | "features" | "notebook";

const HASHES: Record<SiteView, string> = {
  home: "#/",
  features: "#/features",
  notebook: "#/notebook",
};

function viewFromHash(): SiteView {
  if (typeof window === "undefined") return "home";
  const h = window.location.hash;
  if (h.startsWith("#/features")) return "features";
  if (h.startsWith("#/notebook")) return "notebook";
  return "home";
}

// Корневой оркестратор: вкладки продукта на единственном маршруте «/»,
// Lenis ↔ ScrollTrigger, прелоадер, курсор «перо и чернила», сессия, модалка входа
export default function AppShell() {
  const [view, setView] = useState<SiteView>("home");
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [ready, setReady] = useState(false);
  // Маркетинговые вью держатся смонтированными: GSAP и SplitText мутируют их DOM,
  // поэтому размонтирование вкладок опасно — переключаем видимостью
  const [featuresMounted, setFeaturesMounted] = useState(false);
  const barRef = useRef<HTMLSpanElement>(null);
  const homeWrapRef = useRef<HTMLDivElement>(null);
  const featuresWrapRef = useRef<HTMLDivElement>(null);

  const navigate = useCallback((to: SiteView) => {
    if (to === viewFromHash()) {
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    window.location.hash = HASHES[to];
  }, []);

  const openAuth = useCallback((tab: "login" | "register" = "login") => {
    setAuthTab(tab);
    setAuthOpen(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* даже при сбое сети cookie истечёт сама */
    }
    setUser(null);
    toast.success("Вы вышли из аккаунта — мысли остались на месте");
  }, []);

  /* ---------- сессия ---------- */
  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => {});
  }, []);

  /* ---------- hash-роутинг вкладок ---------- */
  useEffect(() => {
    // Первый синхронизирующий кадр — в следующем тике, без каскада рендеров
    const raf = requestAnimationFrame(() => setView(viewFromHash()));
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  /* ---------- Lenis, прогресс-бар, якоря ---------- */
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

    // Прогресс-бар: линия 2px акцента, scaleX по прогрессу
    const st = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        if (barRef.current) gsap.set(barRef.current, { scaleX: self.progress });
      },
    });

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
      st.kill();
      if (lenis && raf) {
        gsap.ticker.remove(raf);
        lenis.destroy();
        lenisHolder.current = null;
      }
    };
  }, [navigate]);

  /* ---------- реакция на смену вкладки ---------- */
  useEffect(() => {
    const isNotebook = view === "notebook";
    window.scrollTo(0, 0);
    document.documentElement.classList.toggle("nb-lock", isNotebook);
    if (isNotebook) {
      lenisHolder.current?.stop(); // блокнот скроллится сам, окно — нет
    } else {
      lenisHolder.current?.start();
    }
    // Запоминаем, что вкладку «Возможности» уже открывали — после этого она живёт скрытой
    if (view === "features") {
      const raf = requestAnimationFrame(() => setFeaturesMounted(true));
      return () => cancelAnimationFrame(raf);
    }
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 90);
    return () => window.clearTimeout(t);
  }, [view]);

  // Пересчёт после монтирования «Возможностей» и переключении видимости вью
  useEffect(() => {
    if (!featuresMounted) return;
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(t);
  }, [featuresMounted, view]);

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
    control(homeWrap, view === "home");
    control(featuresWrap, view === "features");
  }, [view, featuresMounted]);

  // Отпускаем скролл, когда прелоадер уходит
  useEffect(() => {
    if (ready) lenisHolder.current?.start();
  }, [ready]);

  const isNotebook = view === "notebook";

  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="noise" aria-hidden="true" />
      {!isNotebook && (
        <div className="progress-line" aria-hidden="true">
          <span ref={barRef} />
        </div>
      )}
      {!isNotebook && (
        <SiteHeader view={view} onNav={navigate} user={user} onOpenAuth={openAuth} onLogout={logout} />
      )}
      <Preloader onDone={() => setReady(true)} />
      <InkCursor />
      <AuthModal
        open={authOpen}
        onOpenChange={setAuthOpen}
        initialTab={authTab}
        onAuthed={(u) => {
          setUser(u);
          setAuthOpen(false);
        }}
      />
      {/* Блочный контейнер; пины ScrollTrigger не должны жить во flex-обёртке.
          Маркетинговые вью не размонтируются — GSAP мутирует их DOM, вкладки переключаются видимостью */}
      <main className="flex-1">
        <div
          ref={homeWrapRef}
          className={view === "home" ? "" : "hidden"}
          inert={view === "home" ? undefined : true}
        >
          <HomeView start={ready} user={user} onNavigate={navigate} onOpenAuth={openAuth} />
        </div>
        {featuresMounted && (
          <div
            ref={featuresWrapRef}
            className={view === "features" ? "" : "hidden"}
            inert={view === "features" ? undefined : true}
          >
            <FeaturesView />
          </div>
        )}
        {view === "notebook" && <NotebookApp user={user} onOpenAuth={openAuth} />}
      </main>
      {!isNotebook && <SiteFooter onNav={navigate} onOpenAuth={openAuth} user={user} />}
    </div>
  );
}
