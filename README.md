# NEON ORBIT 2.0

Локальное 3D-приложение с демо-кредитами (Next.js + Express + Socket.IO + Prisma/SQLite + Three.js).
Здесь версия 1.0 с применёнными изменениями версии 2.0 (физика кубика и рулетки, процедурное дерево,
мультиставки рулетки, анимации Mines, отложенное отображение результатов, миграции Prisma, тесты).

## Запуск
```bash
npm run setup && npm run dev
```
Открыть http://127.0.0.1:3000

## Проверки
```bash
npm run setup:qa      # установка + браузер для Playwright
npm run check:full    # prisma validate, typecheck, unit-тесты, build, e2e
npm run test:physics
```

## Важно
Код собран из текстов, которые выдала нейросеть, правки v2 наложены вручную.
Ни установка пакетов, ни сборка, ни тесты не запускались: сначала выполни `npm install` и `npm run typecheck`
и исправь возможные ошибки.

Исходные тексты: `docs/NEON_ORBIT_1.0_full_text.md` и `docs/NEON_ORBIT_2.0_full_text.md`.
