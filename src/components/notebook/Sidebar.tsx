"use client";

import { useMemo, useState } from "react";
import {
  Folder as FolderIcon,
  FolderPlus,
  LogOut,
  Paperclip,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { collectTags, pluralRu, useNotebook } from "./store";
import { useSettings } from "./settings";
import { avatarColor } from "@/components/site/SiteHeader";
import { cn } from "@/lib/utils";

// Левая панель блокнота: поиск, избранное, папки, заметки, теги, корзина, аккаунт
export default function Sidebar({ onLogout }: { onLogout: () => void }) {
  const notes = useNotebook((s) => s.notes);
  const folders = useNotebook((s) => s.folders);
  const attachments = useNotebook((s) => s.attachments);
  const search = useNotebook((s) => s.search);
  const setSearch = useNotebook((s) => s.setSearch);
  const tagFilter = useNotebook((s) => s.tagFilter);
  const setTagFilter = useNotebook((s) => s.setTagFilter);
  const openNote = useNotebook((s) => s.openNote);
  const openAttachment = useNotebook((s) => s.openAttachment);
  const openGraph = useNotebook((s) => s.openGraph);
  const createNote = useNotebook((s) => s.createNote);
  const toggleStar = useNotebook((s) => s.toggleStar);
  const restoreNote = useNotebook((s) => s.restoreNote);
  const deleteNoteForever = useNotebook((s) => s.deleteNoteForever);
  const createFolder = useNotebook((s) => s.createFolder);
  const renameFolder = useNotebook((s) => s.renameFolder);
  const deleteFolder = useNotebook((s) => s.deleteFolder);
  const setAttachModal = useNotebook((s) => s.setAttachModal);
  const setSidebar = useNotebook((s) => s.setSidebar);
  const user = useNotebook((s) => s.user);
  const tabs = useNotebook((s) => s.tabs);
  const activeKey = useNotebook((s) => s.activeKey);
  // Настройки: показ тегов и подтверждения удаления
  const showTags = useSettings((s) => s.settings.showTags);
  const confirmDelete = useSettings((s) => s.settings.confirmDelete);

  const [folderInput, setFolderInput] = useState("");
  const [addingFolder, setAddingFolder] = useState(false);
  const [editingFolder, setEditingFolder] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [trashOpen, setTrashOpen] = useState(false);

  const tags = useMemo(() => collectTags(notes), [notes]);

  const query = search.trim().toLowerCase();
  const visibleNotes = useMemo(
    () =>
      notes.filter((n) => {
        if (n.trashed) return false;
        if (tagFilter && !n.content.toLowerCase().includes(`#${tagFilter}`)) return false;
        if (!query) return true;
        return n.title.toLowerCase().includes(query) || n.content.toLowerCase().includes(query);
      }),
    [notes, query, tagFilter]
  );
  const favorites = visibleNotes.filter((n) => n.starred);
  const trashed = notes.filter((n) => n.trashed);

  const submitFolder = async () => {
    const name = folderInput.trim();
    if (!name) {
      setAddingFolder(false);
      return;
    }
    try {
      await createFolder(name);
      toast.success(`Папка «${name}» создана`);
      setFolderInput("");
      setAddingFolder(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось создать папку");
    }
  };

  const submitRename = async (id: string) => {
    const name = editValue.trim();
    setEditingFolder(null);
    if (!name) return;
    await renameFolder(id, name);
  };

  const activeNoteId = useMemo(() => {
    const t = tabs.find((x) => x.key === activeKey);
    return t?.kind === "note" ? t.id : null;
  }, [tabs, activeKey]);

  const noteRow = (n: (typeof visibleNotes)[number]) => (
    <div
      key={n.id}
      className={cn("nb-item", activeNoteId === n.id && "is-active")}
      onClick={() => openNote(n.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter") openNote(n.id);
      }}
      role="button"
      tabIndex={0}
      aria-label={`Открыть заметку ${n.title}`}
    >
      <span className="nb-item-title">{n.title}</span>
      <span className="nb-item-meta">
        {n.folderId ? (folders.find((f) => f.id === n.folderId)?.name ?? "") : ""}
      </span>
      <button
        type="button"
        className={cn("nb-item-act", n.starred && "text-[#db3996]")}
        onClick={(e) => {
          e.stopPropagation();
          toggleStar(n.id);
        }}
        aria-label={n.starred ? "Убрать из избранного" : "В избранное"}
        title={n.starred ? "Убрать из избранного" : "В избранное"}
      >
        <Star className={cn("h-3.5 w-3.5", n.starred && "fill-current")} />
      </button>
    </div>
  );

  return (
    <aside className="nb-sidebar" aria-label="Список заметок">
      {/* Поиск */}
      <div className="nb-search">
        <Search className="h-4 w-4 opacity-50" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по заметкам…"
          aria-label="Поиск по заметкам"
        />
        {search && (
          <button type="button" onClick={() => setSearch("")} aria-label="Очистить поиск">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Действия */}
      <div className="flex flex-col gap-2 px-3 pt-3">
        <button
          type="button"
          className="nb-primary-btn"
          onClick={() => createNote(null)}
          aria-label="Создать заметку"
        >
          <Plus className="h-4 w-4" /> Новая заметка
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className="nb-ghost-btn"
            onClick={() => setAttachModal(true)}
            aria-label="Создать вложение"
          >
            <Paperclip className="h-3.5 w-3.5" /> Вложение
          </button>
          <button
            type="button"
            className="nb-ghost-btn"
            onClick={() => openGraph()}
            aria-label="Открыть граф связей"
          >
            Граф связей
          </button>
        </div>
      </div>

      <div className="nb-scroll mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {/* Избранное */}
        {favorites.length > 0 && (
          <section className="nb-section">
            <h3 className="nb-section-title">
              <Star className="h-3 w-3 text-[#db3996]" /> избранное · {favorites.length}
            </h3>
            {favorites.map((n) => noteRow(n))}
          </section>
        )}

        {/* Папки */}
        <section className="nb-section">
          <h3 className="nb-section-title">
            <FolderIcon className="h-3 w-3" /> папки · {folders.length}
            <button
              type="button"
              className="nb-section-add"
              onClick={() => setAddingFolder(true)}
              aria-label="Новая папка"
              title="Новая папка"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
          </h3>
          {addingFolder && (
            <div className="nb-folder-add">
              <input
                autoFocus
                value={folderInput}
                onChange={(e) => setFolderInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitFolder();
                  if (e.key === "Escape") setAddingFolder(false);
                }}
                placeholder="Имя папки"
                aria-label="Имя новой папки"
              />
              <button type="button" onClick={submitFolder} aria-label="Сохранить папку">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {folders.map((f) => (
            <div
              key={f.id}
              className="nb-item nb-item-folder"
              onClick={() => createNote(f.id)}
              title={`Новая заметка в «${f.name}»`}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") createNote(f.id);
              }}
            >
              <FolderIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />
              {editingFolder === f.id ? (
                <input
                  autoFocus
                  className="nb-folder-rename"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitRename(f.id);
                    if (e.key === "Escape") setEditingFolder(null);
                  }}
                  aria-label="Новое имя папки"
                />
              ) : (
                <span className="nb-item-title">{f.name}</span>
              )}
              <span className="nb-item-meta">{f._count?.notes ?? 0}</span>
              <span className="nb-item-acts">
                <button
                  type="button"
                  className="nb-item-act"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingFolder(f.id);
                    setEditValue(f.name);
                  }}
                  aria-label="Переименовать папку"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className="nb-item-act text-[#ff7ab0]"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!confirmDelete) {
                      deleteFolder(f.id);
                      return;
                    }
                    if (window.confirm(`Папку «${f.name}» удалить? Заметки останутся без папки.`)) {
                      deleteFolder(f.id);
                    }
                  }}
                  aria-label="Удалить папку"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
          ))}
        </section>

        {/* Заметки */}
        <section className="nb-section">
          <h3 className="nb-section-title">
            заметки · {visibleNotes.length} {pluralRu(visibleNotes.length, "штука", "штуки", "штук")}
          </h3>
          {visibleNotes.length === 0 && (
            <p className="nb-empty">
              {query || tagFilter ? "Ничего не нашлось — попробуй другой запрос" : "Пока пусто. Мысли ждут своей заметки."}
            </p>
          )}
          {visibleNotes.map((n) => noteRow(n))}
        </section>

        {/* Теги */}
        {showTags && tags.length > 0 && (
          <section className="nb-section">
            <h3 className="nb-section-title">теги</h3>
            <div className="flex flex-wrap gap-1.5">
              {tags.slice(0, 24).map((t) => (
                <button
                  key={t.tag}
                  type="button"
                  className={cn("nb-tag", tagFilter === t.tag && "is-active")}
                  onClick={() => setTagFilter(tagFilter === t.tag ? null : t.tag)}
                  aria-label={`Фильтр по тегу ${t.tag}`}
                >
                  #{t.tag}
                  <span>{t.count}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Вложения */}
        {attachments.length > 0 && (
          <section className="nb-section">
            <h3 className="nb-section-title">вложения · {attachments.length}</h3>
            {attachments.slice(0, 12).map((a) => (
              <button
                key={a.id}
                type="button"
                className="nb-item"
                onClick={() => openAttachment(a.id)}
                aria-label={`Открыть вложение ${a.name}`}
              >
                <Paperclip className="h-3.5 w-3.5 shrink-0 opacity-60" />
                <span className="nb-item-title">{a.name}</span>
                <span className="nb-item-meta">{Math.max(1, Math.round(a.size / 1024))} КБ</span>
              </button>
            ))}
          </section>
        )}

        {/* Корзина */}
        <section className="nb-section">
          <button
            type="button"
            className="nb-section-title w-full"
            onClick={() => setTrashOpen((v) => !v)}
            aria-expanded={trashOpen}
          >
            <Trash2 className="h-3 w-3" /> корзина · {trashed.length}
          </button>
          {trashOpen && (
            <div>
              {trashed.length === 0 && <p className="nb-empty">Корзина чиста.</p>}
              {trashed.map((n) => (
                <div key={n.id} className="nb-item nb-item-trash">
                  <span className="nb-item-title">{n.title}</span>
                  <span className="nb-item-acts">
                    <button
                      type="button"
                      className="nb-item-act"
                      onClick={() => restoreNote(n.id)}
                      aria-label="Вернуть заметку"
                      title="Вернуть"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      className="nb-item-act text-[#ff7ab0]"
                      onClick={() => {
                        if (!confirmDelete) {
                          deleteNoteForever(n.id);
                          return;
                        }
                        if (window.confirm(`«${n.title}» удалится навсегда. Точно?`)) deleteNoteForever(n.id);
                      }}
                      aria-label="Удалить навсегда"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Карточка пользователя */}
      <div className="nb-user">
        <span
          className="user-chip-avatar"
          style={{ backgroundColor: user ? avatarColor(user.email) : "#0593c6" }}
          aria-hidden="true"
        >
          {user ? (user.name ?? user.email)[0].toUpperCase() : "M"}
        </span>
        <div className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium">{user?.name ?? "Без имени"}</span>
          <span className="block truncate text-[11px] text-white/40">{user?.email}</span>
        </div>
        <button
          type="button"
          className="nb-item-act"
          onClick={() => {
            onLogout();
            setSidebar(false);
          }}
          aria-label="Выйти из аккаунта"
          title="Выйти"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
