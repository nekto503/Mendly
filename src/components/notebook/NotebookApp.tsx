"use client";

import { useEffect } from "react";
import { FileDown, NotebookPen, RefreshCw, Waypoints } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useNotebook } from "./store";
import TabBar from "./TabBar";
import Sidebar from "./Sidebar";
import NoteWorkarea from "./NoteWorkarea";
import AttachmentView from "./AttachmentView";
import GraphView from "./GraphView";
import CommandPalette from "./CommandPalette";
import AttachmentsModal from "./AttachmentsModal";
import type { PublicUser } from "./types";

// Экран-заглушка для неавторизованных: блокнот открывается после входа
function AuthGate({ onOpenAuth }: { onOpenAuth: (tab: "login" | "register") => void }) {
  return (
    <div className="nb-root flex min-h-[100dvh] items-center justify-center px-5">
      <div className="w-full max-w-[520px] rounded-[28px] border border-white/10 bg-[rgba(6,32,43,0.75)] p-9 text-center shadow-[0_60px_120px_-50px_rgba(0,0,0,0.8)] backdrop-blur">
        <p className="nb-logo mx-auto">
          <NotebookPen className="h-4 w-4" />
        </p>
        <h1 className="mt-6 font-display text-3xl font-bold text-paper">
          Блокнот открывается после входа
        </h1>
        <p className="mx-auto mt-4 max-w-[40ch] text-sm leading-relaxed text-white/55">
          Так заметки синхронизируются между телефоном и компьютером, а ссылки, теги и вложения
          остаются только твоими.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            className="btn btn-flame"
            onClick={() => onOpenAuth("register")}
          >
            Создать аккаунт
          </button>
          <button
            type="button"
            className="btn btn-ghost-inv"
            onClick={() => onOpenAuth("login")}
          >
            Войти
          </button>
        </div>
        <ul className="mt-9 flex flex-col gap-3 text-left text-sm text-white/55">
          <li className="flex items-center gap-3">
            <RefreshCw className="h-4 w-4 shrink-0 text-[#0593c6]" />
            телефон и компьютер видят одни и те же заметки
          </li>
          <li className="flex items-center gap-3">
            <Waypoints className="h-4 w-4 shrink-0 text-[#0593c6]" />
            внутренние ссылки, теги и граф мыслей
          </li>
          <li className="flex items-center gap-3">
            <FileDown className="h-4 w-4 shrink-0 text-[#0593c6]" />
            markdown, вложения и экспорт в PDF
          </li>
        </ul>
      </div>
    </div>
  );
}

// Пустая рабочая область: ни одной открытой вкладки
function EmptyState() {
  const createNote = useNotebook((s) => s.createNote);
  const setPalette = useNotebook((s) => s.setPalette);
  const openGraph = useNotebook((s) => s.openGraph);
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-8 text-center">
      <div className="nb-logo mx-auto opacity-70">
        <NotebookPen className="h-5 w-5" />
      </div>
      <h2 className="font-display text-3xl font-bold text-paper">Место готово к мыслям</h2>
      <p className="max-w-[44ch] text-sm leading-relaxed text-white/50">
        Открой заметку в списке слева или создай новую. Командная палитра — Ctrl+K, граф связей —
        вкладка сверху.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" className="btn btn-flame" onClick={() => createNote(null)}>
          Новая заметка
        </button>
        <button type="button" className="btn btn-ghost-inv" onClick={() => setPalette(true)}>
          Ctrl+K — палитра
        </button>
        <button type="button" className="btn btn-ghost-inv" onClick={() => openGraph()}>
          Граф связей
        </button>
      </div>
    </div>
  );
}

type Props = {
  user: PublicUser | null;
  onOpenAuth: (tab: "login" | "register") => void;
};

// Блокнот MINDLY: тёмный интерфейс, вкладки файлов, редактор markdown, граф и палитра
export default function NotebookApp({ user, onOpenAuth }: Props) {
  const loading = useNotebook((s) => s.loading);
  const notes = useNotebook((s) => s.notes);
  const attachments = useNotebook((s) => s.attachments);
  const tabs = useNotebook((s) => s.tabs);
  const activeKey = useNotebook((s) => s.activeKey);
  const sidebarOpen = useNotebook((s) => s.sidebarOpen);
  const setSidebar = useNotebook((s) => s.setSidebar);
  const setPalette = useNotebook((s) => s.setPalette);
  const logout = useNotebook((s) => s.logout);
  const refresh = useNotebook((s) => s.refresh);

  const isAuthed = !!user;

  /* Загрузка данных при входе */
  useEffect(() => {
    if (user) useNotebook.getState().init(user);
  }, [user?.id]);  

  /* Фоновая синхронизация: поллинг и обновление по фокусу окна */
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => refresh(), 30000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [user?.id, refresh]);  

  /* Ctrl+K — командная палитра */
  useEffect(() => {
    if (!user) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [user?.id, setPalette]);  

  if (!user) return <AuthGate onOpenAuth={onOpenAuth} />;

  const activeTab = tabs.find((t) => t.key === activeKey) ?? null;
  const activeNote =
    activeTab?.kind === "note" && activeTab.id ? notes.find((n) => n.id === activeTab.id) : null;

  const goSite = () => {
    window.location.hash = "#/";
  };

  const onLogout = async () => {
    await logout();
    goSite();
  };

  return (
    <div className="nb-root flex h-[100dvh] flex-col">
      <TabBar user={user} onGoSite={goSite} onLogout={onLogout} />

      <div className="flex min-h-0 flex-1">
        {/* Сайдбар: постоянный на десктопе */}
        <Sidebar onLogout={onLogout} />

        {/* Сайдбар на мобильных — шторкой */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebar}>
          <SheetContent side="left" className="border-white/10 bg-[#04151c] p-0 text-paper">
            <SheetTitle className="sr-only">Список заметок</SheetTitle>
            <div className="nb-sheet-sidebar h-full">
              <Sidebar onLogout={onLogout} />
            </div>
          </SheetContent>
        </Sheet>

        {/* Рабочая область */}
        <main className="min-w-0 flex-1">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <span className="font-mono text-[11px] uppercase tracking-[0.3em] text-white/40">
                открываю блокнот…
              </span>
            </div>
          ) : activeTab?.kind === "note" && activeNote && !activeNote.trashed ? (
            <NoteWorkarea key={activeNote.id} note={activeNote} />
          ) : activeTab?.kind === "attachment" && activeTab.id && attachments.some((a) => a.id === activeTab.id) ? (
            <AttachmentView id={activeTab.id} />
          ) : activeTab?.kind === "graph" ? (
            <GraphView />
          ) : (
            <EmptyState />
          )}
        </main>
      </div>

      <CommandPalette />
      <AttachmentsModal />
    </div>
  );
}
