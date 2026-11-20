import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { EMAIL_RE, publicUser, seedStarterContent, setSessionCookie } from "@/lib/auth";

// Вход через провайдера (google / github).
// В песочнице нет OAuth-ключей, поэтому подтверждение провайдера эмулируется
// на клиенте модальным окном согласия — здесь мы только принимаем результат:
// находим или создаём аккаунт с меткой провайдера и открываем сессию.
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { provider?: string; email?: string; name?: string };
    const provider = body.provider ?? "";
    const email = (body.email ?? "").trim();
    const name = (body.name ?? "").trim();

    if (provider !== "google" && provider !== "github") {
      return NextResponse.json({ ok: false, error: "Неизвестный провайдер входа" }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json(
        { ok: false, error: `Провайдер не передал почту — проверь адрес аккаунта ${provider}` },
        { status: 400 }
      );
    }

    let user = await db.user.findUnique({ where: { email } });
    if (!user) {
      user = await db.user.create({
        data: { email, name: name || null, provider, passwordHash: null },
      });
      await seedStarterContent(user.id);
    }

    const res = NextResponse.json({ ok: true, user: publicUser(user) });
    setSessionCookie(res, user.id);
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Сервер не смог выполнить вход через провайдера" },
      { status: 500 }
    );
  }
}
