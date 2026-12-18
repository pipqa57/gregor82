# NEON ORBIT 3.0

Spatial Neo-Luxury — интерактивная 3D-платформа
с шестью играми и виртуальными DEMO-кредитами.

Проект предназначен для локального запуска,
демонстрации графики, физики и серверных игровых механик.

Реальные денежные средства, пополнение банковскими
картами и вывод средств не поддерживаются.

## Игры

- Rocket — мультиплеерный Crash
- European Roulette
- Plinko — Quantum Cascade
- Mines — Cyber Vault
- Wheel — Cyber Reactor
- Dice — Crystal Dynamics

## Технологии

### Frontend

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Zustand
- Framer Motion
- Three.js
- React Three Fiber
- Drei
- Postprocessing
- Cannon-es
- Web Audio API

### Backend

- Node.js
- Fastify
- Socket.IO
- Prisma
- SQLite

### Testing

- Vitest
- Playwright
- Chromium

## Системные требования

- Node.js 22.12 или новее
- npm
- Современный браузер
- WebGL 2 для полной графики

Рекомендуется актуальная версия Chrome, Edge
или другого браузера с аппаратным ускорением.

## Установка

Из корня проекта:

```bash
npm run setup
```

Скрипт:

1. Создаёт .env при его отсутствии.
2. Устанавливает зависимости.
3. Генерирует Prisma Client.
4. Проверяет Prisma Schema.
5. Применяет версионированные миграции.
6. Проверяет основные файлы проекта.

## Запуск

```bash
npm run dev
```

Frontend:

http://localhost:3000

Backend:

http://localhost:4000

Health:

http://localhost:4000/api/health

## Быстрый запуск

```bash
npm run setup && npm run dev
```

## Демо-баланс

Начальный баланс:

10 000.00 DEMO

Внутренний масштаб:

100 минимальных единиц = 1 DEMO.

Минимальная ставка:

0.10 DEMO.

Максимальная обычная ставка:

1 000.00 DEMO.

Faucet пополняет виртуальный баланс.
Его параметры задаются в .env.

## Provably Fair

Система использует:

- SHA-256 commitment;
- HMAC-SHA256;
- Server Seed;
- Client Seed;
- Nonce;
- детерминированное воспроизведение результата.

После завершения раунда можно открыть
Fair Inspector и проверить опубликованное доказательство.

Предварительный commitment сохраняется клиентом
для последующего сравнения.

При отсутствии сохранённого commitment
интерфейс должен отличать воспроизведение результата
от подтверждения предварительного обязательства.

## Проверка проекта

Базовая диагностика:

```bash
npm run doctor
```

Проверка TypeScript:

```bash
npm run typecheck
```

Математические тесты:

```bash
npm run test:unit
```

Физические тесты:

```bash
npm run test:physics
```

Интеграционные тесты:

```bash
npm run test:integration
```

Установка Chromium:

```bash
npm run browsers:install
```

Браузерные тесты:

```bash
npm run test:e2e
```

Браузерные тесты с видимым окном:

```bash
npm run test:e2e:headed
```

Мобильные тесты:

```bash
npm run test:e2e:mobile
```

Полная проверка:

```bash
npm run check:full
```

Отчёт браузерных тестов:

```bash
npm run test:e2e:report
```

## Production build

```bash
npm run build
npm run start
```

Проект рассчитан на локальную демонстрацию.

Публичное развёртывание требует отдельного
аудита безопасности и эксплуатационной архитектуры.

## База данных

Проверка миграций:

```bash
npm run db:status
```

Применение миграций:

```bash
npm run db:deploy
```

Prisma Studio:

```bash
npm run db:studio
```

Основная локальная база:

apps/server/prisma/neon-orbit.db

Не удаляйте файл базы данных,
если необходимо сохранить пользователей и историю.

Не запускайте migrate reset поверх рабочей базы.

## Боты

В .env:

```dotenv
BOTS_ENABLED=true
BOT_COUNT=8
```

Для отключения:

```dotenv
BOTS_ENABLED=false
```

Боты представляют собой симулированные
DEMO-сессии и должны обозначаться в интерфейсе.

## Графическое качество

Предусмотрены профили LOW, MEDIUM и HIGH.

Профиль влияет на:

- DPR;
- отражения;
- transmission;
- частицы;
- постобработку.

Графика не изменяет серверный результат.

## Если приложение не запускается

### Ошибка версии Node.js

```bash
node -v
npm -v
```

Необходим Node.js 22.12 или новее.

### Ошибка Prisma Client

```bash
npm run db:generate
npm run db:validate
npm run db:deploy
```

### Ошибка соединения

Проверить:

http://localhost:4000/api/health

Проверить значения:

```dotenv
WEB_ORIGIN=http://localhost:3000
NEXT_PUBLIC_SERVER_URL=http://localhost:4000
```

Адрес сайта должен соответствовать WEB_ORIGIN.

### WebGL недоступен

Проверить аппаратное ускорение браузера.

При его отсутствии интерфейс должен использовать
предусмотренный режим совместимости.

### Нет звука

Нажать на любой интерактивный элемент страницы.

Браузеры могут запрещать запуск AudioContext
до первого пользовательского действия.

### Порт занят

Остановить предыдущий процесс Node.js
или изменить параметры запуска и .env.

### Playwright не находит Chromium

```bash
npm run browsers:install
```

## Архитектурные ограничения

- SQLite рассчитан на локальную демонстрацию.
- Серверный игровой движок работает в одном процессе.
- Сервер является источником истины для баланса.
- Клиентская анимация не рассчитывает выплату.
- Web Worker используется для физики отображения.
- Задержка интерфейса не скрывает сетевые пакеты.
- Целевые 60 FPS зависят от устройства и GPU.

## Лицензионные и ресурсные особенности

Визуальные модели создаются процедурно.

Звуки синтезируются через Web Audio API.

Внешние платные сервисы, облачные модели,
удалённые текстуры и загружаемые MP3
для работы игр не требуются.
