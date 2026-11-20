# Task 2-a: Бэкенд лендинга MINDLY (база данных + API)

Дата: 2025-11-20
Ответственный: backend-агент (task 2-a)

## Выполнено

### 1. Prisma-схема — файл `prisma/schema.prisma` (ИЗМЕНЁН)
- Существующие модели `User` и `Post` сохранены без изменений.
- В конец файла добавлена модель:

```prisma
// Заявка на ранний доступ MINDLY
model WaitlistEntry {
  id        String   @id @default(cuid())
  email     String   @unique
  createdAt DateTime @default(now())
}
```

### 2. Применение схемы — `bun run db:push`
Команда выполнена в `/home/z/my-project`, результат: УСПЕХ.

```
Datasource "db": SQLite database "custom.db" at "file:/home/z/my-project/db/custom.db"
🚀  Your database is now in sync with your Prisma schema. Done in 10ms
✔ Generated Prisma Client (v6.19.2)
```

- `.env` содержит `DATABASE_URL=file:/home/z/my-project/db/custom.db` — база та самая.
- Проверка через `$queryRaw`: таблицы в `db/custom.db` — `Post, User, WaitlistEntry`; таблица создана, записей 0.

### 3. API Route Handler — файл `src/app/api/waitlist/route.ts` (СОЗДАН)
- `export const dynamic = "force-dynamic"` (без кеширования).
- Импорты: `NextResponse` из `next/server`, `db` из `@/lib/db`, `Prisma` из `@prisma/client` (для проверки кода ошибки P2002).
- Комментарии на русском, `console.log` отсутствуют.

### 4. Проверка `src/lib/db.ts` (СУЩЕСТВОВАЛ РАНЕЕ, НЕ ИЗМЕНЯЛСЯ)
- Экспортирует `db` — синглтон `PrismaClient` (кеш в `globalThis` для dev-режима).
- `tsconfig.json` содержит paths `"@/*": ["./src/*"]` — импорт `@/lib/db` разрешается корректно.

### 5. Проверки качества
- `bun run lint` — без ошибок и предупреждений.
- Смоук-тест через curl на работающем dev-сервере (записи после теста удалены, счётчик снова 0):
  - `GET /api/waitlist` → 200 `{"count":0}`
  - `POST` email `not-an-email` → 400 `{"ok":false,"error":"Проверь адрес — похоже, опечатка"}`
  - `POST` email `"  smoke.test+mindly@example.com  "` → 200 `{"ok":true,"already":false}` (тримминг работает)
  - `POST` тот же email повторно → 200 `{"ok":true,"already":true}` (ветка P2002 работает)
  - `GET` после добавления → 200 `{"count":1}`
- dev.log ошибок не содержит, роуты компилируются и отвечают быстро.

## Контракты API (для фронтенд-агента)

### POST /api/waitlist
Тело запроса: JSON `{ "email": string }` (Content-Type: application/json).

| Ситуация | Статус | Тело ответа |
|---|---|---|
| Невалидный email (после trim не проходит `/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/`) или некорректный JSON / не строка | 400 | `{"ok":false,"error":"Проверь адрес — похоже, опечатка"}` |
| Новая заявка сохранена | 200 | `{"ok":true,"already":false}` |
| Email уже есть в базе (Prisma P2002) | 200 | `{"ok":true,"already":true}` |
| Ошибка сервера/БД | 500 | `{"ok":false,"error":"Сервер не смог сохранить заявку — попробуй ещё раз"}` |

Примечание: email триммится, регистр сохраняется как введён (lowercase не выполняется).

### GET /api/waitlist
| Ситуация | Статус | Тело ответа |
|---|---|---|
| Успех | 200 | `{"count": <number>}` — всего записей в WaitlistEntry |
| Ошибка БД | 500 | `{"ok":false,"error":"Не удалось получить счётчик заявок — попробуй позже"}` |

## Итог по файлам
- ИЗМЕНЁН: `prisma/schema.prisma` (добавлена модель WaitlistEntry)
- СОЗДАН: `src/app/api/waitlist/route.ts`
- НЕ ТРОНУТЫ: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, компоненты, `src/lib/db.ts`, `.env`, остальные файлы.
