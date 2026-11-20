"use client";

// Командная палитра (Ctrl+K): поиск по командам, заметкам и вложениям — как в Obsidian

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Columns2,
  FileDown,
  FileText,
  LogOut,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Settings,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { exportActiveNote, useNotebook } from "./store";
import { useSettings } from "./settings";
import { cn } from "@/lib/utils";

// Один пункт палитры: команда, заметка или вложение
type PaletteItem = {
  key: string;
  icon: LucideIcon;
  label: string;
  run: () => void;
};

// Строка результата: подсветка активной, hover мышью, клик выполняет
function PaletteRow({
  item,
  index,
  activeIndex,
  onHover,
  registerRef,
}: {
  item: PaletteItem;
  index: number;
  activeIndex: number;
  onHover: (index: number) => void;
  registerRef: (index: number, el: HTMLButtonElement | null) => void;
}) {
  const Icon = item.icon;
  const isActive = index === activeIndex;
  return (
    <button
      ref={(el) => {
        registerRef(index, el);
      }}
      type="button"
      onMouseEnter={() => onHover(index)}
      onClick={item.run}
      className={cn(
        "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[14px] transition-colors",
        isActive ? "bg-[color:var(--nb-hover)] text-[color:var(--nb-text)]" : "text-[color:var(--nb-muted)]"
      )}
    >
      <Icon className="h-4 w-4 shrink-0 opacity-70" />
      <span className="truncate">{item.label}</span>
    </button>
  );
}

export default function CommandPalette() {
  const paletteOpen = useNotebook((s) => s.paletteOpen);
  const setPalette = useNotebook((s) => s.setPalette);
  const notes = useNotebook((s) => s.notes);
  const attachments = useNotebook((s) => s.attachments);
  const createNote = useNotebook((s) => s.createNote);
  const openNote = useNotebook((s) => s.openNote);
  const openAttachment = useNotebook((s) => s.openAttachment);
  const openGraph = useNotebook((s) => s.openGraph);
  const setMode = useNotebook((s) => s.setMode);
  const logout = useNotebook((s) => s.logout);
  const setSettingsOpen = useSettings((s) => s.setOpen);

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const registerRowRef = (index: number, el: HTMLButtonElement | null) => {
    rowRefs.current[index] = el;
  };

  // По открытию: чистим запрос, сбрасываем выбор, фокус в поле — в следующем кадре, без каскада рендеров
  useEffect(() => {
    if (!paletteOpen) return;
    const raf = requestAnimationFrame(() => {
      setQuery("");
      setActive(0);
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [paletteOpen]);

  // Escape закрывает палитру, даже если фокус ушёл с поля ввода
  useEffect(() => {
    if (!paletteOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPalette(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [paletteOpen, setPalette]);

  // Команды — фильтруются по подписи
  const commands = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const all: PaletteItem[] = [
      {
        key: "cmd:new-note",
        icon: Plus,
        label: "Новая заметка",
        run: () => {
          void createNote(); // createNote сама открывает вкладку созданной заметки
          setPalette(false);
        },
      },
      {
        key: "cmd:graph",
        icon: Waypoints,
        label: "Граф связей",
        run: () => {
          openGraph();
          setPalette(false);
        },
      },
      {
        key: "cmd:export-pdf",
        icon: FileDown,
        label: "Экспорт текущей заметки в PDF",
        run: () => {
          const st = useNotebook.getState();
          const tab = st.tabs.find((t) => t.key === st.activeKey);
          if (tab?.kind !== "note") {
            toast.info("Сначала открой заметку — экспортирую то, что открыто");
            setPalette(false);
            return;
          }
          exportActiveNote();
          setPalette(false);
        },
      },
      {
        key: "cmd:mode-edit",
        icon: Pencil,
        label: "Режим: правка",
        run: () => {
          setMode("edit");
          setPalette(false);
        },
      },
      {
        key: "cmd:mode-split",
        icon: Columns2,
        label: "Режим: правка и чтение",
        run: () => {
          setMode("split");
          setPalette(false);
        },
      },
      {
        key: "cmd:mode-read",
        icon: BookOpen,
        label: "Режим: чтение",
        run: () => {
          setMode("read");
          setPalette(false);
        },
      },
      {
        key: "cmd:settings",
        icon: Settings,
        label: "Открыть настройки",
        run: () => {
          setSettingsOpen(true);
          setPalette(false);
        },
      },
      {
        key: "cmd:logout",
        icon: LogOut,
        label: "Выйти из аккаунта",
        run: () => {
          void logout();
          setPalette(false);
        },
      },
    ];
    if (!q) return all;
    return all.filter((c) => c.label.toLowerCase().includes(q));
  }, [query, createNote, openGraph, setMode, logout, setPalette, setSettingsOpen]);

  // Заметки — по заголовку и содержимому, максимум 8
  const noteItems = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter(
        (n) =>
          !n.trashed &&
          (!q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      )
      .slice(0, 8)
      .map<PaletteItem>((n) => ({
        key: `note:${n.id}`,
        icon: FileText,
        label: n.title || "Без названия",
        run: () => {
          openNote(n.id);
          setPalette(false);
        },
      }));
  }, [query, notes, openNote, setPalette]);

  // Вложения — по имени, максимум 4
  const attachmentItems = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    return attachments
      .filter((a) => !q || a.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map<PaletteItem>((a) => ({
        key: `att:${a.id}`,
        icon: Paperclip,
        label: a.name,
        run: () => {
          openAttachment(a.id);
          setPalette(false);
        },
      }));
  }, [query, attachments, openAttachment, setPalette]);

  // Плоский список в порядке отрисовки — по нему идёт навигация с клавиатуры
  const items = useMemo(
    () => [...commands, ...noteItems, ...attachmentItems],
    [commands, noteItems, attachmentItems]
  );
  const indexByKey = useMemo(() => new Map(items.map((item, i) => [item.key, i])), [items]);

  // Активный индекс, безопасный при сузившемся списке — без состояния-дубля
  const safeActive = items.length === 0 ? 0 : Math.min(active, items.length - 1);

  // Активная строка всегда в зоне видимости
  useEffect(() => {
    rowRefs.current[safeActive]?.scrollIntoView({ block: "nearest" });
  }, [safeActive]);

  // Клавиши работают в поле ввода (оно всегда в фокусе при открытой палитре)
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const total = items.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (total > 0) setActive(Math.min(safeActive + 1, total - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (total > 0) setActive(Math.max(safeActive - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[safeActive]?.run();
    }
  };

  if (!paletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm"
      onMouseDown={() => setPalette(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Командная палитра"
        className="mx-auto mt-[12vh] w-[min(640px,92vw)] overflow-hidden rounded-2xl border border-[color:var(--nb-line)] bg-[color:var(--nb-panel)] shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Поле поиска */}
        <div className="flex items-center gap-3 border-b border-[color:var(--nb-line)] px-4">
          <Search className="h-4 w-4 shrink-0 opacity-60" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Команда, заметка или вложение…"
            autoComplete="off"
            spellCheck={false}
            className="h-12 flex-1 bg-transparent text-[15px] text-[color:var(--nb-text)] outline-none placeholder:text-[color:var(--nb-faint)]"
          />
          <span className="rounded-md border border-[color:var(--nb-line)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[color:var(--nb-muted)]">
            esc
          </span>
        </div>

        {/* Секции результатов */}
        <div className="max-h-[46vh] overflow-y-auto py-2">
          {items.length === 0 && (
            <p className="px-4 py-8 text-center text-[13px] text-[color:var(--nb-muted)]">
              Ничего не нашлось — но мысли точно есть
            </p>
          )}

          {commands.length > 0 && (
            <section>
              <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--nb-faint)]">
                Команды
              </p>
              {commands.map((item) => (
                <PaletteRow
                  key={item.key}
                  item={item}
                  index={indexByKey.get(item.key) ?? 0}
                  activeIndex={safeActive}
                  onHover={setActive}
                  registerRef={registerRowRef}
                />
              ))}
            </section>
          )}

          {noteItems.length > 0 && (
            <section>
              <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--nb-faint)]">
                Заметки
              </p>
              {noteItems.map((item) => (
                <PaletteRow
                  key={item.key}
                  item={item}
                  index={indexByKey.get(item.key) ?? 0}
                  activeIndex={safeActive}
                  onHover={setActive}
                  registerRef={registerRowRef}
                />
              ))}
            </section>
          )}

          {attachmentItems.length > 0 && (
            <section>
              <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--nb-faint)]">
                Вложения
              </p>
              {attachmentItems.map((item) => (
                <PaletteRow
                  key={item.key}
                  item={item}
                  index={indexByKey.get(item.key) ?? 0}
                  activeIndex={safeActive}
                  onHover={setActive}
                  registerRef={registerRowRef}
                />
              ))}
            </section>
          )}
        </div>

        {/* Футер с подсказкой */}
        <p className="border-t border-[color:var(--nb-line)] px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[color:var(--nb-faint)]">
          ↑↓ выбор · Enter открыть · Esc закрыть
        </p>
      </div>
    </div>
  );
}
