# Polza Agency — тестовое задание

TypeScript + PostgreSQL (Docker) + Next.js (App Router).

## Требования

Docker, Node.js 20+.

## Запуск

```bash
cp .env.example .env
npm install
npm run db:up            # Postgres на localhost:5433, схема применяется автоматически
npm run load:companies   # задача 1: 20 JSON → таблица companies
npm run db:queries       # задача 1: три аналитических запроса
npm run load:reviews     # задача 3: review.csv → review_import + проверки аномалий
npm run dev              # задача 2: http://localhost:3100/companies
```

Остановить базу вместе с данными: `npm run db:down -- -v`.

Порт Postgres меняется через `POSTGRES_PORT` в `.env` (по умолчанию 5433, потому что 5432 обычно занят локальной установкой).

## Тесты

```bash
npm test        # 27 юнит-тестов
npm run typecheck
npm run build
```

## Результаты

| Задача | Где смотреть |
|---|---|
| 1. Загрузка в Postgres | [`db/schema.sql`](db/schema.sql), [`db/queries.sql`](db/queries.sql), [`scripts/load-companies.ts`](scripts/load-companies.ts) |
| 2. Страница `/companies` | [`app/companies/page.tsx`](app/companies/page.tsx), скриншоты и проверка — [`docs/TASK2-TESTING.md`](docs/TASK2-TESTING.md) |
| 3. Аномалии в `review.csv` | [`ANOMALIES.md`](ANOMALIES.md), проверки — [`db/anomalies.sql`](db/anomalies.sql) |

Загрузка компаний: 1000 записей в файлах, 6 дублей по `id`, в базе 994. Повторный запуск ничего не дублирует.

## Структура

```
app/                страница /companies (Server Component)
data/data_pack/     исходная выгрузка: 20 JSON + review.csv
db/                 schema.sql, queries.sql, anomalies.sql
scripts/            загрузчики
src/lib/            нормализация, CSV-парсер, доступ к базе
tests/              юнит-тесты
```

Секреты в репозиторий не коммитятся — только [`.env.example`](.env.example).
