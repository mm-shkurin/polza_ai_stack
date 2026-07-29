# Polza Agency — тестовое задание

Стек: TypeScript + PostgreSQL (Docker) + Next.js (App Router).

## Требования

- Docker + Docker Compose
- Node.js 20+

## Запуск

```bash
cp .env.example .env       # при необходимости поменяйте порт/пароль
npm install
npm run db:up              # поднимает Postgres и применяет db/schema.sql
npm run load:companies     # загружает data/data_pack/page_001..020.json
npm run db:queries         # выполняет три запроса из db/queries.sql
```

Порт Postgres по умолчанию — `5433` (5432 часто занят локальной установкой). Меняется через `POSTGRES_PORT` в `.env`.

Остановить и удалить базу вместе с данными:

```bash
npm run db:down -- -v
```

## Задача 1: выгрузка → Postgres

**Данные.** `data/data_pack/page_001.json … page_020.json` — 20 страниц по 50 записей, поле `total` объявляет 1000 компаний. Схема записи выведена из данных: `id, name, category, city, address, rating, reviews_count, site, phone`. `rating` и `site` бывают `null`.

**Схема** — [`db/schema.sql`](db/schema.sql). Одна таблица `companies`:

- `id` (внешний идентификатор API) — первичный ключ;
- `dedup_key` — нормализованный ключ `name|city|address` под уникальным индексом;
- ограничения на диапазон: `rating` в `0..5`, `reviews_count >= 0`;
- индексы: `city`, `category`, частичный по `rating`, GIN + `pg_trgm` по `name` под поиск `ILIKE '%…%'` для страницы `/companies`;
- `source_file` и `loaded_at` — чтобы было видно, из какой страницы пришла запись.

**Дедупликация** двухуровневая:

1. В памяти — по `id` и по нормализованному ключу `name+city+address` (нижний регистр, схлопнутые пробелы, снятые кавычки и точки).
2. В базе — первичный ключ и `companies_dedup_key_uniq` плюс `ON CONFLICT DO NOTHING`, поэтому повторный запуск скрипта ничего не дублирует.

**Результат загрузки:**

```
files read              : 20
total declared by API   : 1000
records read            : 1000
duplicates by id        : 6
duplicates by name/city/address : 0
rejected (invalid)      : 0
inserted                : 994
rows in companies       : 994
```

То есть API заявляет 1000 записей, но 6 из них — повторы `id` между страницами; уникальных компаний 994. Повторный запуск даёт `inserted: 0`.

Нормализация полей при загрузке: телефон приводится к `+7XXXXXXXXXX`, сайту достраивается схема и снимается хвостовой слэш, нечитаемый URL и рейтинг вне диапазона `0..5` пишутся как `NULL` — каждая такая правка попадает в отчёт, а не молча теряется.

**Запросы** — [`db/queries.sql`](db/queries.sql):

1. топ-5 категорий по числу компаний;
2. средний рейтинг по городам среди компаний с `reviews_count >= 10`;
3. доля компаний с сайтом по категориям.

## Задача 2: страница /companies

```bash
npm run dev        # http://localhost:3100/companies
```

Next.js 16 (App Router). Страница `/companies` — Server Component: запрос в Postgres выполняется на сервере, клиент получает готовый HTML, строка подключения в бандл не попадает. Фильтры живут в query-параметрах (`?search=…&city=…`), поэтому состояние страницы переживает перезагрузку и им можно поделиться ссылкой.

- поиск по названию — `ILIKE '%…%'` поверх GIN-индекса `pg_trgm`;
- фильтр по городу — точное совпадение, список городов берётся из базы;
- выдача ограничена 100 строками, общее число совпадений считается отдельно и выводится в «Найдено».

Скриншоты и разбор «как проверял» — [`docs/TASK2-TESTING.md`](docs/TASK2-TESTING.md).

## Тесты

```bash
npm test        # vitest, юнит-тесты нормализации и дедупликации
npm run typecheck
```

## Структура

```
data/data_pack/     исходная выгрузка (20 JSON + review.csv)
db/schema.sql       схема, индексы, ограничения
db/queries.sql      три аналитических запроса
scripts/            скрипты загрузки
src/lib/            нормализация записей, подключение к базе
tests/              юнит-тесты
```

## Секреты

Реальный `.env` в репозиторий не коммитится (см. `.gitignore`), в репозитории только [`.env.example`](.env.example).
