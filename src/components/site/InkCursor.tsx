"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

// ============================================================
// Курсор «перо» (без следа): один наконечник, который поворачивается
// по движению — сам и есть курсор, никакой ленты за ним не бежит.
// Над полями ввода перо уступает место мигающей каретке.
// На touch-устройствах и при prefers-reduced-motion не включается.
// ============================================================

export default function InkCursor() {
  const nibRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return; // нативный курсор остаётся

    const nib = nibRef.current;
    const caret = caretRef.current;
    if (!nib || !caret) return;

    document.documentElement.classList.add("has-cursor");

    const pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    let last = { x: pos.x, y: pos.y };
    let angle = -Math.PI / 2;
    let angleTarget = angle;
    let mode: "idle" | "link" | "field" = "idle";

    const nibX = gsap.quickTo(nib, "x", { duration: 0.26, ease: "power3" });
    const nibY = gsap.quickTo(nib, "y", { duration: 0.26, ease: "power3" });
    const nibRot = gsap.quickTo(nib, "rotation", { duration: 0.35, ease: "power3" });

    gsap.set([nib, caret], { x: pos.x, y: pos.y });

    /* ---------- движение: перо доворачивается по ходу ---------- */
    const move = (e: MouseEvent) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      const dx = pos.x - last.x;
      const dy = pos.y - last.y;
      if (Math.abs(dx) + Math.abs(dy) > 2.5) {
        angleTarget = Math.atan2(dy, dx) + Math.PI / 2;
        last = { x: pos.x, y: pos.y };
      }
      nibX(pos.x);
      nibY(pos.y);
      gsap.set(caret, { x: pos.x, y: pos.y });

      let diff = angleTarget - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      angle += diff * 0.2;
      nibRot((angle * 180) / Math.PI);
    };

    /* ---------- состояния над элементами ---------- */
    const applyMode = (next: typeof mode) => {
      if (next === mode) return;
      mode = next;
      // перо: полноформатно в покое, мягко сжимается над интерактивом,
      // исчезает в поле ввода — там его заменяет каретка
      gsap.to(nib, {
        scale: mode === "idle" ? 1 : mode === "field" ? 0 : 0.45,
        autoAlpha: mode === "field" ? 0 : 1,
        duration: 0.34,
        ease: "power3.out",
      });
      gsap.to(caret, {
        autoAlpha: mode === "field" ? 1 : 0,
        duration: 0.2,
      });
    };

    const over = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const field = target.closest(
        "input:not([type='checkbox']):not([type='radio']):not([type='button']), textarea"
      );
      if (field) {
        applyMode("field");
        return;
      }
      const hit = target.closest("a, button, [role='button'], label, summary, [data-cursor]");
      if (hit) {
        applyMode("link");
        return;
      }
      applyMode("idle");
    };

    /* ---------- клик: тихое касание пера, без брызг ---------- */
    const down = () => {
      gsap.fromTo(
        nib,
        { scale: mode === "idle" ? 0.7 : 0.3 },
        {
          scale: mode === "idle" ? 1 : mode === "field" ? 0 : 0.45,
          duration: 0.5,
          ease: "elastic.out(1, 0.4)",
        }
      );
    };

    window.addEventListener("mousemove", move, { passive: true });
    window.addEventListener("mouseover", over, { passive: true });
    window.addEventListener("mousedown", down, { passive: true });

    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseover", over);
      window.removeEventListener("mousedown", down);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);

  return (
    <>
      <div ref={nibRef} className="ink-nib" aria-hidden="true">
        {/* Наконечник пера: ромб с прорезью, как у настоящей ручки */}
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
          <path d="M13 1.5 L21.5 21 L13 15.8 L4.5 21 Z" fill="#fcffff" />
          <circle cx="13" cy="12.6" r="1.7" fill="#db3996" />
        </svg>
      </div>
      <div ref={caretRef} className="ink-caret" aria-hidden="true" />
    </>
  );
}
