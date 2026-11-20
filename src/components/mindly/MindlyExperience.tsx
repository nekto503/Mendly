"use client";

import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { lenisHolder } from "@/lib/scroll";
import Preloader from "./Preloader";
import Cursor from "./Cursor";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import Hero from "./sections/Hero";
import Manifest from "./sections/Manifest";
import CoreScene from "./sections/CoreScene";
import Tape from "./sections/Tape";
import Numbers from "./sections/Numbers";
import FeatureRows from "./sections/FeatureRows";
import Finale from "./sections/Finale";

// Корневой оркестратор: Lenis ↔ ScrollTrigger, прелоадер, курсор, прогресс, якоря
export default function MindlyExperience() {
  const [ready, setReady] = useState(false);
  const barRef = useRef<HTMLSpanElement>(null);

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

    // Все якорные ссылки — плавно, через Lenis
    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href^='#']") as HTMLAnchorElement | null;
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
  }, []);

  // Отпускаем скролл, когда прелоадер уходит
  useEffect(() => {
    if (ready) lenisHolder.current?.start();
  }, [ready]);

  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="noise" aria-hidden="true" />
      <div className="progress-line" aria-hidden="true">
        <span ref={barRef} />
      </div>
      <SiteHeader />
      <Preloader onDone={() => setReady(true)} />
      <Cursor />
      <main className="flex-1">
        <Hero start={ready} />
        <Manifest />
        <CoreScene />
        <Tape />
        <Numbers />
        <FeatureRows />
        <Finale />
      </main>
      <SiteFooter />
    </div>
  );
}
