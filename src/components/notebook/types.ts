// Типы блокнота MINDLY — общий контракт клиента и стора

export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
  provider: string; // email | google | github
};

export type NoteAttachment = {
  id: string;
  name: string;
  mime: string;
  size: number;
};

export type Note = {
  id: string;
  title: string;
  content: string;
  starred: boolean;
  trashed: boolean;
  folderId: string | null;
  createdAt: string;
  updatedAt: string;
  attachments: NoteAttachment[];
};

export type Folder = {
  id: string;
  name: string;
  createdAt: string;
  _count?: { notes: number };
};

export type Attachment = {
  id: string;
  name: string;
  mime: string;
  size: number;
  data: string; // текст содержимого либо data:URL для картинок
  noteId: string | null;
  createdAt: string;
};

// Вкладки сверху — как в браузере: заметки, вложения и граф связей
export type TabKind = "note" | "attachment" | "graph";

export type OpenTab = {
  key: string; // `${kind}:${id}`
  kind: TabKind;
  id: string | null; // null — для графа
  title: string;
};

export type EditorMode = "edit" | "split" | "read";

export type NewAttachmentInput = {
  name: string;
  mime: string;
  content: string;
  noteId?: string | null;
};
