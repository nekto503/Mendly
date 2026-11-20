"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { IconArrowDown, IconMonitor, IconGithub, IconMarkdown, IconFile } from "../icons";

// Горизонтальная лента: секция пинится, трек уезжает по x, внутри панелей — параллакс
const PANELS = [
  {
    n: "01",
    t: "Всё в браузере",
    d: "Телефон, компьютер, планшет — открой вкладку mindly.app и пиши. Ни установок, ни «скачай под свою ОС», ни потерянных версий файла.",
    art: IconMonitor,
  },
  {
    n: "02",
    t: "GitHub — рядом",
    d: "Вставь ссылку на репозиторий, issue или gist — она станет живой карточкой внутри заметки. Код и мысли больше не живут по разным углам.",
    art: IconGithub,
  },
  {
    n: "03",
    t: "Markdown без трения",
    d: "Решётка, дефис, кавычка — структура появляется сама, пока ты просто пишешь. Формат, который переживёт любой экспорт.",
    art: IconMarkdown,
  },
  {
    n: "04",
    t: "Файлы и PDF",
    d: "Прикрепляй документы и картинки к заметке, а когда нужно показать мир — собирай всё в аккуратный PDF одной кнопкой.",
    art: IconFile,
  },
];

export default function Tape() {
  const secRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = secRef.current;
    if (!sec) return;
    const mm = gsap.matchMedia();

    // Мобильный фолбэк: вертикальный стек с появлениями
    mm.add("(max-width: 767px) and (prefers-reduced-motion: no-preference)", () => {
      const items = gsap.utils.toArray<HTMLElement>(".tape-panel, .tape-intro", sec);
      const tweens = items.map((el) =>
        gsap.from(el, {
          autoAlpha: 0,
          y: 48,
          duration: 0.9,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
        })
      );
      return () =>
        tweens.forEach((t) => {
          t.scrollTrigger?.kill();
          t.kill();
        });
    });

    // Десктоп: пин + горизонтальный проезд ленты
    mm.add("(min-width: 768px) and (prefers-reduced-motion: no-preference)", () => {
      const track = trackRef.current;
      if (!track) return;

      const dist = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const tween = gsap.to(track, {
        x: () => -dist(),
        ease: "none",
        scrollTrigger: {
          trigger: sec,
          start: "top top",
          end: () => "+=" + dist(),
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      // Параллакс внутри панелей: элементы с data-hspeed плывут с разной скоростью
      const inners = gsap.utils
        .toArray<HTMLElement>("[data-hspeed]", sec)
        .map((el) => {
          const sp = parseFloat(el.dataset.hspeed ?? "0.4");
          return gsap.fromTo(
            el,
            { x: 70 * sp },
            {
              x: -70 * sp,
              ease: "none",
              scrollTrigger: {
                trigger: (el.parentElement ?? el) as HTMLElement,
                containerAnimation: tween,
                start: "left right",
                end: "right left",
                scrub: true,
              },
            }
          );
        });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        inners.forEach((t) => {
          t.scrollTrigger?.kill();
          t.kill();
        });
      };
    });

    return () => mm.revert();
  }, []);

  return (
    <section ref={secRef} id="tape" className="tape relative overflow-hidden bg-deep text-paper">
      <div className="tape-pin md:flex md:h-screen md:items-center">
        <div
          ref={trackRef}
          className="tape-track flex flex-col gap-8 px-[6vw] py-[12vh] md:w-max md:flex-row md:items-stretch md:gap-[5vw] md:py-0"
        >
          <div className="tape-intro flex shrink-0 flex-col justify-center md:w-[36vw]">
            <h2 className="section-label">
              <span className="idx">03</span>детали и процесс
            </h2>
            <p className="tape-title">
              Детали,
              <br />
              которые решают
            </p>
            <p className="tape-sub">
              Мелочи, из которых складывается привычка записывать: браузер вместо установки, живые ссылки вместо
              мёртвого текста, экспорт вместо скриншотов.
            </p>
            <span className="tape-cue" aria-hidden="true">
              <IconArrowDown className="h-5 w-5" />
            </span>
          </div>

          {PANELS.map((p) => (
            <article key={p.n} className="tape-panel shrink-0">
              <div className="flex items-start justify-between">
                <span className="tape-idx" aria-hidden="true">
                  {p.n}
                </span>
                <span className="tape-ico">
                  <p.art />
                </span>
              </div>
              <div>
                <h3 data-hspeed="0.25">{p.t}</h3>
                <p data-hspeed="0.5">{p.d}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
