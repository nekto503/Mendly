"use client";

import { useEffect, useRef } from "react";
import { gsap, SplitText } from "@/lib/gsap";
import MagneticButton from "../MagneticButton";
import { IconSpark, IconArrowDown } from "../icons";

// HERO: гигантский заголовок собирается по буквам, фон — параллакс и «дыхание» свечений
export default function Hero({ start }: { start: boolean }) {
  const secRef = useRef<HTMLElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const overRef = useRef<HTMLParagraphElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const actRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const startedRef = useRef(false);

  // Старт интро по сигналу прелоадера
  useEffect(() => {
    if (start) startedRef.current = true;
    if (start && tlRef.current) tlRef.current.play();
  }, [start]);

  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const sec = secRef.current;
      if (!sec) return;

      // Заголовок: буквы поднимаются из «тумана» (без mask — чтобы не резать кириллические «й» и «ы»)
      const split = new SplitText(titleRef.current!, { type: "chars" });
      gsap.set(split.chars, { yPercent: 120, autoAlpha: 0 });
      gsap.set([overRef.current, subRef.current, actRef.current, hintRef.current], { autoAlpha: 0, y: 30 });

      const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
      tl.to(split.chars, { yPercent: 0, autoAlpha: 1, duration: 1.05, stagger: 0.035 }, 0)
        .to(overRef.current, { autoAlpha: 1, y: 0, duration: 0.8 }, 0.3)
        .to(subRef.current, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.6)
        .to(actRef.current, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.72)
        .to(hintRef.current, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.95);
      tlRef.current = tl;
      if (startedRef.current) tl.play();

      // Параллакс гигантского контурного слова
      const par = gsap.to(wordRef.current, {
        yPercent: 24,
        ease: "none",
        scrollTrigger: { trigger: sec, start: "top top", end: "bottom top", scrub: true },
      });

      // Мягкие переливы свечений
      const glows = gsap.utils
        .toArray<HTMLElement>(".hero-glow", sec)
        .map((g, i) =>
          gsap.to(g, { xPercent: i ? -7 : 8, yPercent: i ? 7 : -8, duration: 7 + i * 2, ease: "sine.inOut", repeat: -1, yoyo: true })
        );

      return () => {
        split.revert();
        tl.kill();
        par.scrollTrigger?.kill();
        par.kill();
        glows.forEach((g) => g.kill());
        tlRef.current = null;
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <section
      ref={secRef}
      id="hero"
      className="relative flex min-h-[100svh] flex-col justify-center overflow-hidden bg-paper pb-24 pt-28"
    >
      <div className="hero-glow hero-glow-a" aria-hidden="true" />
      <div className="hero-glow hero-glow-b" aria-hidden="true" />
      <div ref={wordRef} className="hero-word" aria-hidden="true">
        MINDLY
      </div>
      <div className="u-container relative z-10">
        <p ref={overRef} className="hero-overline">
          <IconSpark />
          заметки, которые всегда с тобой — в браузере
        </p>
        <h1 ref={titleRef} className="hero-title">
          Место для
          <br />
          <span>твоих</span> <em>мыслей</em>
        </h1>
        <p ref={subRef} className="hero-sub">
          MINDLY — блокнот, который живёт в браузере. Записывай на телефоне, открывай на компьютере: мысли
          синхронизируются сами, а ты просто пишешь.
        </p>
        <div ref={actRef} className="hero-actions">
          <MagneticButton href="#finale" className="btn btn-primary" ariaLabel="Перейти к раннему доступу">
            Начать писать
          </MagneticButton>
          <MagneticButton href="#core" className="btn btn-ghost" ariaLabel="Посмотреть, как это работает">
            Как это работает
            <IconArrowDown className="h-4 w-4" />
          </MagneticButton>
        </div>
      </div>
      <div ref={hintRef} className="hero-hint" aria-hidden="true">
        <span>скролль</span>
        <span className="hint-line" />
      </div>
    </section>
  );
}
