"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import MagneticButton from "./MagneticButton";

// Фиксированная шапка: прозрачная на hero, после скролла — blur-подложка и тонкая рамка
const NAV = [
  { href: "#manifest", label: "Манифест" },
  { href: "#core", label: "Возможности" },
  { href: "#tape", label: "Детали" },
  { href: "#numbers", label: "Цифры" },
];

export default function SiteHeader() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    // Переключение «стеклянного» состояния по прогрессу скролла
    const st = ScrollTrigger.create({
      start: 80,
      end: "max",
      onToggle: (self) => ref.current?.classList.toggle("is-scrolled", self.isActive),
    });
    return () => st.kill();
  }, []);

  return (
    <header ref={ref} className="site-header">
      <div className="u-container flex h-16 items-center justify-between md:h-20">
        <a href="#hero" className="logo" aria-label="MINDLY — наверх">
          MINDLY
          <span className="logo-dot" aria-hidden="true" />
        </a>
        <nav className="hidden items-center gap-10 md:flex" aria-label="Разделы страницы">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="nav-link">
              {n.label}
            </a>
          ))}
        </nav>
        <MagneticButton href="#finale" className="btn-mini hidden sm:inline-flex" ariaLabel="Перейти к форме раннего доступа">
          Ранний доступ
        </MagneticButton>
      </div>
    </header>
  );
}
