"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { gsap } from "@/lib/gsap";
import MagneticButton from "../MagneticButton";
import type { PublicUser } from "@/components/notebook/types";

type Props = {
  user: PublicUser | null;
  onNotebook: () => void;
  onOpenAuth: () => void;
};

// ФИНАЛ: цветочный «горизонт» с параллаксом, большой призыв и кнопка в блокнот
export default function Finale({ user, onNotebook, onOpenAuth }: Props) {
  const secRef = useRef<HTMLElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = secRef.current;
    if (!sec) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: sec, start: "top 65%", once: true },
        defaults: { ease: "expo.out" },
      });
      tl.from(".ft-banner", { y: 90, autoAlpha: 0, duration: 1.2 })
        .from(".ft-line", { y: 70, autoAlpha: 0, stagger: 0.16, duration: 1.1 }, 0.3)
        .from(".finale-sub", { y: 30, autoAlpha: 0, duration: 0.9, ease: "power3.out" }, 0.6)
        .from(".finale-actions", { y: 30, autoAlpha: 0, duration: 0.9, ease: "power3.out" }, 0.75);

      // Параллакс внутри баннера: кадр «дышит» при скролле
      const par = gsap.to(bannerRef.current, {
        yPercent: 14,
        ease: "none",
        scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true },
      });

      // Свечение фона медленно «дышит»
      const glows = gsap.utils
        .toArray<HTMLElement>(".finale-glow, .finale-glow-b", sec)
        .map((g, i) =>
          gsap.to(g, { scale: i ? 1.15 : 0.92, duration: 9 + i * 3, ease: "sine.inOut", repeat: -1, yoyo: true })
        );
      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
        par.scrollTrigger?.kill();
        par.kill();
        glows.forEach((g) => g.kill());
      };
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={secRef} id="finale" className="relative overflow-hidden bg-deep py-[16vh] text-paper md:py-[20vh]">
      <div className="finale-glow" aria-hidden="true" />
      <div className="finale-glow-b" aria-hidden="true" />
      <div className="u-container relative z-10 flex flex-col items-center text-center">
        <h2 className="section-label">
          <span className="idx">06</span>финал — и начало
        </h2>

        {/* Цветочный горизонт: кадр, который подтягивается скроллом */}
        <div
          className="ft-banner relative mt-12 w-full max-w-[880px] overflow-hidden rounded-[24px] border border-white/10"
          aria-hidden="true"
        >
          <div className="relative aspect-[21/9] w-full overflow-hidden">
            <div ref={bannerRef} className="absolute -inset-y-[14%] inset-x-0">
              <Image
                src="/images/flowers.jpg"
                alt=""
                fill
                sizes="(max-width: 1023px) 100vw, 880px"
                className="object-cover"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-[rgba(4,21,28,0.55)] via-transparent to-transparent" />
          </div>
          <p className="absolute bottom-5 left-6 font-mono text-[10px] uppercase tracking-[0.28em] text-white/70">
            утро · кофе · одна открытая вкладка
          </p>
        </div>

        <h3 className="finale-title mt-14">
          <span className="ft-line block">Твои мысли заслуживают</span>
          <span className="ft-line block">
            <em>одного места</em>
          </span>
        </h3>
        <p className="finale-sub">
          MINDLY уже открыт для всех: регистрация занимает полминуты, заметки живут в браузере и
          следуют за тобой между телефоном и компьютером.
        </p>
        <div className="finale-actions mt-10 flex flex-wrap items-center justify-center gap-4">
          <MagneticButton
            type="button"
            className="btn btn-flame"
            ariaLabel="Открыть блокнот"
            onClick={onNotebook}
          >
            {user ? "Продолжить в блокноте" : "Открыть блокнот"}
          </MagneticButton>
          {!user && (
            <MagneticButton
              type="button"
              className="btn btn-ghost-inv"
              ariaLabel="Создать аккаунт"
              onClick={onOpenAuth}
            >
              Создать аккаунт
            </MagneticButton>
          )}
        </div>
        <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.26em] text-white/40">
          почта · google · github — вход без установки приложений
        </p>
      </div>
    </section>
  );
}
