"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

// Кастомный курсор: точка + догоняющее кольцо, инверсия через mix-blend difference.
// На touch-устройствах и при prefers-reduced-motion — скрыт.
export default function Cursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!fine || reduced || !dot || !ring) return;

    document.documentElement.classList.add("has-cursor");
    gsap.set([dot, ring], { x: window.innerWidth / 2, y: window.innerHeight / 2 });

    const dx = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power3" });
    const dy = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power3" });
    const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" });
    const ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });

    const move = (e: MouseEvent) => {
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
    };
    // Кольцо реагирует на интерактивные элементы
    const over = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const hit = target?.closest("a, button, input, [data-cursor]");
      gsap.to(ring, { scale: hit ? 1.7 : 1, duration: 0.35, ease: "power3.out" });
      gsap.to(dot, { scale: hit ? 0.4 : 1, duration: 0.35, ease: "power3.out" });
    };

    window.addEventListener("mousemove", move, { passive: true });
    window.addEventListener("mouseover", over, { passive: true });
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseover", over);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);

  return (
    <>
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring" aria-hidden="true" />
    </>
  );
}
