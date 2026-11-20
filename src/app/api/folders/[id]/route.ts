import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAuthUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

// Переименование папки
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Нужен вход" }, { status: 401 });
  const { id } = await params;

  const existing = await db.folder.findFirst({ where: { id, userId: user.id } });
  if (!existing) return NextResponse.json({ ok: false, error: "Папка не найдена" }, { status: 404 });

  try {
    const body = (await req.json()) as { name?: string };
    const name = (body.name ?? "").trim();
    if (!name) return NextResponse.json({ ok: false, error: "У папки должно быть имя" }, { status: 400 });
    const folder = await db.folder.update({ where: { id }, data: { name } });
    return NextResponse.json({ ok: true, folder });
  } catch {
    return NextResponse.json({ ok: false, error: "Не удалось переименовать папку" }, { status: 500 });
  }
}

// Удаление папки: заметки остаются без папки
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const user = await getAuthUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Нужен вход" }, { status: 401 });
  const { id } = await params;

  const existing = await db.folder.findFirst({ where: { id, userId: user.id } });
  if (!existing) return NextResponse.json({ ok: false, error: "Папка не найдена" }, { status: 404 });

  await db.folder.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
