"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { gsap } from "@/lib/gsap";
import { toast } from "sonner";
import MagneticButton from "../MagneticButton";
import { IconCheck } from "../icons";

// Русские склонения для счётчика людей в списке
function pluralPeople(n: number) {
  const d10 = n % 10;
  const d100 = n % 100;
  if (d10 === 1 && d100 !== 11) return "человек";
  if (d10 >= 2 && d10 <= 4 && (d100 < 12 || d100 > 14)) return "человека";
  return "человек";
}

// ФИНАЛ + CTA: свечение усиливается, магнитная форма раннего доступа (POST /api/waitlist)
export default function Finale() {
  const secRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [count, setCount] = useState<number | null>(null);

  // Живой счётчик списка ожидания
  useEffect(() => {
    fetch("/api/waitlist")
      .then((r) => r.json())
      .then((d) => setCount(typeof d?.count === "number" ? d.count : null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const sec = secRef.current;
    if (!sec) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline({
        scrollTrigger: { trigger: sec, start: "top 65%", once: true },
        defaults: { ease: "expo.out" },
      });
      tl.from(".ft-line", { y: 70, autoAlpha: 0, stagger: 0.16, duration: 1.1 })
        .from(".finale-sub", { y: 30, autoAlpha: 0, duration: 0.9, ease: "power3.out" }, 0.35)
        .from(".finale-form-wrap", { y: 30, autoAlpha: 0, duration: 0.9, ease: "power3.out" }, 0.5);
      // Свечение фона медленно «дышит» и усиливается к финалу
      const glows = gsap.utils
        .toArray<HTMLElement>(".finale-glow, .finale-glow-b", sec)
        .map((g, i) =>
          gsap.to(g, { scale: i ? 1.15 : 0.92, duration: 9 + i * 3, ease: "sine.inOut", repeat: -1, yoyo: true })
        );
      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
        glows.forEach((g) => g.kill());
      };
    });
    return () => mm.revert();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const email = inputRef.current?.value.trim() ?? "";
    if (!email) return;
    setStatus("sending");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setStatus("done");
        toast.success(data.already ? "Ты уже в списке раннего доступа" : "Ты в списке раннего доступа");
        setCount((c) => (typeof c === "number" && !data.already ? c + 1 : c));
      } else {
        setStatus("idle");
        toast.error(data?.error ?? "Что-то пошло не так — попробуй ещё раз");
      }
    } catch {
      setStatus("idle");
      toast.error("Нет связи с сервером — попробуй ещё раз");
    }
  };

  return (
    <section ref={secRef} id="finale" className="relative overflow-hidden bg-deep py-[20vh] text-paper">
      <div className="finale-glow" aria-hidden="true" />
      <div className="finale-glow-b" aria-hidden="true" />
      <div className="u-container relative z-10 flex flex-col items-center text-center">
        <h2 className="section-label">
          <span className="idx">06</span>ранний доступ
        </h2>
        <h3 className="finale-title mt-10">
          <span className="ft-line block">Твои мысли заслуживают</span>
          <span className="ft-line block">
            <em>одного места</em>
          </span>
        </h3>
        <p className="finale-sub">
          Ранний доступ открываем по очереди, без спешки. Оставь почту — напишем первыми, как только двери
          распахнутся.
        </p>
        <div className="finale-form-wrap w-full max-w-[560px]">
          {status === "done" ? (
            <div className="done-card text-left">
              <IconCheck className="mt-1 h-5 w-5 shrink-0 text-flame" />
              <div>
                <p className="font-semibold">Ты в списке раннего доступа</p>
                <p className="mt-1 text-sm opacity-65">
                  Письмо придёт до запуска. А до тех пор — тишина, как и положено месту для мыслей.
                </p>
              </div>
            </div>
          ) : (
            <form className="waitlist-form" onSubmit={submit}>
              <input
                ref={inputRef}
                type="email"
                required
                className="field"
                placeholder="твоя@почта.ru"
                aria-label="Электронная почта для раннего доступа"
              />
              <MagneticButton type="submit" disabled={status === "sending"} className="btn btn-flame">
                {status === "sending" ? "Отправляю…" : "Занять место"}
              </MagneticButton>
            </form>
          )}
          <p className="waitlist-count" aria-live="polite">
            {count === null
              ? "список только открылся"
              : count > 0
                ? `уже в списке: ${count} ${pluralPeople(count)}`
                : "будешь первым — список только открылся"}
          </p>
        </div>
      </div>
    </section>
  );
}
