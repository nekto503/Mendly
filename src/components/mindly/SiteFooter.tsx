"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

// Подвал: контурный логотип с параллаксом, якорные ссылки, копирайт.
// mt-auto прижимает футер к низу, когда контент короче экрана.
const LINKS = [
  { href: "#manifest", label: "Манифест" },
  { href: "#core", label: "Возможности" },
  { href: "#tape", label: "Детали" },
  { href: "#features", label: "Что внутри" },
  { href: "#finale", label: "Ранний доступ" },
];

export default function SiteFooter() {
  const wordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // Слово «выплывает» снизу при въезде в подвал
      const tw = gsap.fromTo(
        wordRef.current,
        { yPercent: 30 },
        {
          yPercent: 0,
          ease: "none",
          scrollTrigger: { trigger: wordRef.current, start: "top bottom", end: "bottom bottom", scrub: true },
        }
      );
      return () => {
        tw.scrollTrigger?.kill();
        tw.kill();
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <footer className="relative mt-auto overflow-hidden border-t border-white/10 bg-deep text-paper">
      <div className="u-container py-16 md:py-20">
        <div ref={wordRef} className="footer-word" aria-hidden="true">
          MINDLY
        </div>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          <div>
            <p className="font-display text-xl italic text-flame">место для твоих мыслей</p>
            <p className="mt-4 max-w-[32ch] text-sm leading-relaxed text-white/55">
              Все заметки живут в браузере: начинаешь на телефоне — продолжаешь на компьютере.
            </p>
          </div>
          <nav aria-label="Навигация в подвале" className="flex flex-col gap-3">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className="footer-link">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex flex-col gap-3 text-sm text-white/55 md:items-end">
            <span className="font-mono text-xs uppercase tracking-[0.24em] text-white/45">hello@mindly.app</span>
            <span>Запуск — этой зимой</span>
          </div>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/45">
          <span>© 2025 MINDLY</span>
          <span className="font-mono uppercase tracking-[0.2em]">сделано в браузере — как и всё остальное</span>
        </div>
      </div>
    </footer>
  );
}
