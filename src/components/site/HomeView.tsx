"use client";

import Hero from "@/components/mindly/sections/Hero";
import Manifest from "@/components/mindly/sections/Manifest";
import Numbers from "@/components/mindly/sections/Numbers";
import Finale from "@/components/mindly/sections/Finale";
import type { PublicUser } from "@/components/notebook/types";
import type { SiteView } from "./AppShell";

type Props = {
  start: boolean;
  user: PublicUser | null;
  onNavigate: (v: SiteView) => void;
  onOpenAuth: (tab: "login" | "register") => void;
};

// Вкладка «Главная»: hero с фото → манифест → цифры → финал с кнопкой в блокнот
export default function HomeView({ start, user, onNavigate, onOpenAuth }: Props) {
  return (
    <>
      <Hero
        start={start}
        user={user}
        onNotebook={() => onNavigate("notebook")}
        onFeatures={() => onNavigate("features")}
      />
      <Manifest />
      <Numbers />
      <Finale
        user={user}
        onNotebook={() => onNavigate("notebook")}
        onOpenAuth={() => onOpenAuth("register")}
      />
    </>
  );
}
