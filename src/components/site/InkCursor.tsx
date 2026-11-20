"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";

// ============================================================
// Курсор «перо и чернила»:
//  - чернильный след на canvas: линия с затуханием и градиентом
//    прибой (#0593C6) → пламя (#DB3996), при клике — брызги;
//  - «перо» — ромбовидный наконечник, поворачивается по движению;
//  - над интерактивом перо сжимается, кольцо раскрывается с подписью;
//  - над текстовыми полями — мигающая каретка.
// На touch-устройствах и при prefers-reduced-motion курсор не включается.
// ============================================================

const TIDE = [5, 147, 198] as const;
const FLAME = [219, 57, 150] as const;

function mixColor(k: number, alpha: number): string {
  const r = Math.round(TIDE[0] + (FLAME[0] - TIDE[0]) * k);
  const g = Math.round(TIDE[1] + (FLAME[1] - TIDE[1]) * k);
  const b = Math.round(TIDE[2] + (FLAME[2] - TIDE[2]) * k);
  return `rgba(${r},${g},${b},${alpha})`;
}

type Pt = { x: number; y: number; t: number };
type Drop = { x: number; y: number; vx: number; vy: number; t: number };

export default function InkCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nibRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return; // нативный курсор остаётся

    const canvas = canvasRef.current;
    const nib = nibRef.current;
    const ring = ringRef.current;
    const caret = caretRef.current;
    if (!canvas || !nib || !ring || !caret) return;

    document.documentElement.classList.add("has-cursor");

    /* ---------- canvas: размер под devicePixelRatio ---------- */
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    /* ---------- состояние ---------- */
    const points: Pt[] = [];
    const drops: Drop[] = [];
    const pos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    let last = { x: pos.x, y: pos.y };
    let angle = -Math.PI / 2;
    let angleTarget = angle;
    let mode: "idle" | "link" | "label" | "field" = "idle";

    const nibX = gsap.quickTo(nib, "x", { duration: 0.26, ease: "power3" });
    const nibY = gsap.quickTo(nib, "y", { duration: 0.26, ease: "power3" });
    const nibRot = gsap.quickTo(nib, "rotation", { duration: 0.35, ease: "power3" });
    const ringX = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" });
    const ringY = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });

    gsap.set([nib, ring, caret], { x: pos.x, y: pos.y });

    /* ---------- отрисовка каждого кадра ---------- */
    const draw = () => {
      const now = performance.now();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      // Чернильный след: сегменты с возрастом до 650 мс
      const life = 650;
      while (points.length && now - points[0].t > life) points.shift();
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        const k = i / points.length;
        const alpha = (1 - (now - b.t) / life) * 0.85;
        if (alpha <= 0) continue;
        ctx.strokeStyle = mixColor(k, alpha);
        ctx.lineWidth = 1 + 2.4 * k;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Брызги от кликов
      while (drops.length && now - drops[0].t > 620) drops.shift();
      for (const d of drops) {
        d.x += d.vx;
        d.y += d.vy;
        d.vx *= 0.92;
        d.vy *= 0.92;
        const alpha = 1 - (now - d.t) / 620;
        ctx.fillStyle = mixColor(0.8, alpha * 0.7);
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.6 + 2.4 * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    gsap.ticker.add(draw);

    /* ---------- движение ---------- */
    const move = (e: MouseEvent) => {
      pos.x = e.clientX;
      pos.y = e.clientY;
      points.push({ x: pos.x, y: pos.y, t: performance.now() });
      if (points.length > 28) points.shift();

      const dx = pos.x - last.x;
      const dy = pos.y - last.y;
      if (Math.abs(dx) + Math.abs(dy) > 2.5) {
        angleTarget = Math.atan2(dy, dx) + Math.PI / 2; // перо смотрит «носом» по ходу
        last = { x: pos.x, y: pos.y };
      }

      nibX(pos.x);
      nibY(pos.y);
      ringX(pos.x);
      ringY(pos.y);
      gsap.set(caret, { x: pos.x, y: pos.y });

      // Плавный доворот пера
      let diff = angleTarget - angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      angle += diff * 0.2;
      nibRot((angle * 180) / Math.PI);
    };

    /* ---------- состояния над элементами ---------- */
    const applyMode = (next: typeof mode, label?: string) => {
      if (next === mode && label === undefined) return;
      mode = next;
      const labelText = ring.querySelector<HTMLElement>(".ink-label");
      if (labelText && label !== undefined) labelText.textContent = label;
      // перо: полноформатно в покое, сжимается в режимах, исчезает в поле ввода
      gsap.to(nib, {
        scale: mode === "idle" ? 1 : mode === "field" ? 0 : 0.3,
        autoAlpha: mode === "field" ? 0 : 1,
        duration: 0.32,
        ease: "power3.out",
      });
      // кольцо с подписью раскрывается только над интерактивом
      gsap.to(ring, {
        autoAlpha: mode === "idle" ? 0 : 1,
        scale: mode === "label" ? 2.05 : mode === "link" ? 1.45 : 0.6,
        duration: 0.38,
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
      const hit = target.closest("a, button, [role='button'], label, summary, [data-cursor]") as HTMLElement | null;
      if (hit) {
        applyMode("label", hit.dataset.cursor ?? "");
        return;
      }
      applyMode("idle", " ");
    };

    /* ---------- клик: брызги чернил ---------- */
    const down = (e: MouseEvent) => {
      gsap.fromTo(nib, { scale: mode === "idle" ? 0.7 : 0.24 }, {
        scale: mode === "idle" ? 1 : mode === "field" ? 0 : 0.3,
        duration: 0.5,
        ease: "elastic.out(1, 0.4)",
      });
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 1.6 + Math.random() * 2.8;
        drops.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          t: performance.now(),
        });
      }
    };

    window.addEventListener("mousemove", move, { passive: true });
    window.addEventListener("mouseover", over, { passive: true });
    window.addEventListener("mousedown", down, { passive: true });

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseover", over);
      window.removeEventListener("mousedown", down);
      gsap.ticker.remove(draw);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="ink-canvas" aria-hidden="true" />
      <div ref={ringRef} className="ink-ring" aria-hidden="true">
        <span className="ink-label" />
      </div>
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
