# NEON ORBIT 4.0

Spatial Neo-Luxury — локальная многопользовательская
демонстрационная игровая платформа.

Проект использует исключительно виртуальные DEMO-кредиты.

Реальные денежные платежи, депозиты и вывод средств
не поддерживаются.

## Игры

1. Crash — Orbital Ascent
2. Roulette — European Royale
3. Cyber Slots — Neon Fortune
4. Plinko — Quantum Cascade
5. Mines — Cyber Vault
6. Cyber Wheel — Cyber Reactor
7. Neon Dice — Crystal Dynamics

## Технологии

Frontend:

- Next.js App Router
- React 19
- TypeScript
- Zustand
- Framer Motion
- Tailwind CSS
- Three.js
- React Three Fiber
- Drei
- Postprocessing
- Web Audio API
- Cannon-es

Backend:

- Node.js
- Fastify
- Socket.IO
- Prisma
- SQLite
- HMAC-SHA256

Testing:

- Vitest
- Playwright

## Требования

- Node.js 22.12 или новее
- npm
- Современный браузер
- WebGL2 для полноценного 3D-режима

## Первый запуск

Из корневой директории проекта:

npm run setup && npm run dev

Команда setup должна:

1. Создать .env из .env.example, если файл отсутствует.
2. Установить зависимости.
3. Сгенерировать Prisma Client.
4. Проверить Prisma schema.
5. Применить версионные миграции.
6. Выполнить диагностику окружения.

Если package-lock.json существует, используется npm ci.

## Локальные адреса

Frontend:

http://localhost:3000

Backend:

http://localhost:4000

Health check:

http://localhost:4000/api/health

## Маршруты

/                    — Лобби
/games/crash         — Crash
/games/roulette      — Roulette
/games/slots         — Cyber Slots
/games/plinko        — Plinko
/games/mines         — Mines
/games/wheel         — Cyber Wheel
/games/dice          — Neon Dice
/profile             — Профиль
/leaderboard         — Рейтинг
/fairness            — Проверка честности

## Работа с базой данных

Проверка схемы:

npm run db:validate

Генерация Prisma Client:

npm run db:generate

Применение миграций:

npm run db:deploy

Проверка миграций:

npm run db:status

Открытие Prisma Studio:

npm run db:studio

Для обновления существующей базы используются
версионные миграции Prisma.

Не используйте db push для замены штатных миграций.

## Проверка TypeScript

npx tsc --noEmit

npm run typecheck

## Unit-тесты

npm run test

## Математика Cyber Slots

npm run test:slots

Тесты проверяют:

- веса символов;
- десять фиксированных линий;
- правила WILD;
- SCATTER;
- корректность денежной арифметики;
- все 1 048 576 комбинаций остановок;
- аналитический RTP;
- геометрию и динамику барабанов.

Теоретический RTP Neon Fortune:

96.4995384%

## Интеграционные тесты

npm run test:integration

Тесты должны использовать отдельную временную SQLite-базу.

## Установка Chromium

npm run browsers:install

## Браузерные тесты

npm run test:e2e

Запуск с отображением браузера:

npm run test:e2e:headed

Просмотр отчёта:

npm run test:e2e:report

## Production build

npm run build

## Production start

npm run start

## Полная автоматическая проверка

npm run check:full

## Защита рабочей версии Roulette

Однократно на доверенной исходной версии:

npm run roulette:capture

Для последующих проверок:

npm run roulette:check

## Release Gate

npm run qa:release

Отчёт сохраняется:

qa/reports/release-report.json

Логи:

qa/reports/logs/

## Provably Fair

В персональных играх используется детерминированная
генерация результата HMAC-SHA256.

Перед ставкой игрок получает Server Seed Hash.

После завершения раунда доступны:

- Server Seed
- Client Seed
- Nonce
- Исходные параметры
- Результат
- Идентификатор версии алгоритма

На странице /fairness можно независимо воспроизвести
результат раунда.

Проверка подтверждает соответствие раскрытого seed
предварительному commitment и воспроизводимость результата.
Она не является доказательством отсутствия всех возможных
форм недобросовестного поведения оператора.

## Восстановление соединения

Socket.IO принадлежит глобальному Persistent Layout.

Переход между игровыми маршрутами не должен создавать
новое подключение.

После потери соединения клиент получает актуальный
server snapshot.

Неподтверждённые команды нельзя повторно отправлять
с новым requestId.

## Производительность

Целевая частота рендеринга — 60 FPS.

Графические профили:

LOW
MEDIUM
HIGH

При недоступности WebGL2 применяется режим совместимости.

Фактическая производительность зависит от GPU, браузера,
разрешения и графического профиля.
