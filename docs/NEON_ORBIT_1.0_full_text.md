# NEON ORBIT — 3D Demo Casino

Начинаем разработку проекта **NEON ORBIT** — локального многопользовательского 3D-приложения с виртуальными кредитами, серверной игровой логикой и процедурной графикой.

Все игровые операции выполняются исключительно с демонстрационными кредитами. Платежей, криптовалютных транзакций, вывода денежных средств и интеграций с платёжными системами нет.

> **Важное уточнение о формате работы:** в текущем интерфейсе у меня нет доступа к файловой системе и терминалу. Поэтому я могу предоставить содержимое файлов проекта, конфигурацию и тесты, но не могу физически создать репозиторий или действительно выполнить `npm run build`. В финальном отчёте я разделю статическую проверку кода и проверки, требующие запуска. Не буду выдавать непроведённые тесты за успешно пройденные.

---

# Этап 1. Агент 1 — Principal Architect & Tech Lead

## 1.1. Архитектурный план

Выбираем единый проект с разделением серверного, клиентского и общего кода. Это уменьшает сложность локального запуска и исключает необходимость настройки CORS между отдельными приложениями.

```text
┌────────────────────────────────────────────────────────────┐
│                         BROWSER                            │
│                                                            │
│  Next.js App Router                                        │
│  ├── React UI / Tailwind CSS / Lucide                      │
│  ├── Zustand Store                                         │
│  ├── Three.js / R3F / Drei / Bloom                         │
│  ├── Web Audio API                                         │
│  └── Provably Fair Verifier                                │
└──────────────────────────┬─────────────────────────────────┘
                           │
                     Socket.IO
                           │
┌──────────────────────────▼─────────────────────────────────┐
│                   NODE.JS APPLICATION                      │
│                                                            │
│  Express + Next.js Custom Server                           │
│  ├── Session Manager                                       │
│  ├── Socket.IO Gateway                                     │
│  ├── Crash Engine                                          │
│  ├── Roulette Engine                                       │
│  ├── Mines Engine                                          │
│  ├── Dice Engine                                           │
│  ├── Provably Fair RNG                                     │
│  └── Transaction Manager                                   │
└──────────────────────────┬─────────────────────────────────┘
                           │
                       Prisma ORM
                           │
┌──────────────────────────▼─────────────────────────────────┐
│                         SQLite                             │
│                                                            │
│         User / GameRound / Bet / Transaction               │
└────────────────────────────────────────────────────────────┘
```

### Основные архитектурные решения

| Компонент | Решение |
|---|---|
| Frontend | Next.js App Router, React, TypeScript |
| Backend | Express + Socket.IO |
| База данных | SQLite + Prisma |
| Состояние клиента | Zustand |
| Графика | Three.js, R3F, Drei, Bloom |
| Аудио | Процедурный Web Audio API |
| RNG | SHA-256 с предварительной публикацией хэша |
| Деньги | Целые числа, 100 единиц = 1 кредит |
| Crash | Серверный цикл 20 Hz |
| Синхронизация | Socket.IO snapshots и события |
| Авторизация | Локальный анонимный профиль с секретным токеном |
| Четвёртая игра | 3D Dice |
| Внешние ассеты | Отсутствуют |

### Ключевые инварианты

- Клиент никогда не определяет выигрыш.
- Клиент никогда не устанавливает собственный баланс.
- Списание и начисление выполняются внутри транзакций.
- Повторная ставка с использованным nonce отклоняется.
- Один игрок не может сделать две ставки в одном Crash-раунде.
- Неопубликованный Server Seed не передаётся клиенту.
- Повторный cashout не может создать второе начисление.
- Активная партия Mines сохраняется в базе данных.
- После переподключения клиент получает серверное состояние.

---

## 1.2. Дерево проекта

```text
neon-orbit/
├── package.json
├── tsconfig.json
├── next-env.d.ts
├── next.config.mjs
├── postcss.config.mjs
├── tailwind.config.ts
├── .gitignore
├── .env
├── README.md
│
├── prisma/
│   └── schema.prisma
│
├── shared/
│   ├── contracts.ts
│   └── fair.ts
│
├── server/
│   ├── index.ts
│   ├── database.ts
│   ├── games.ts
│   └── crash.ts
│
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
│
├── client/
│   ├── store.ts
│   ├── audio.ts
│   └── Casino.tsx
│
├── components/
│   ├── FairModal.tsx
│   ├── RouletteTable.tsx
│   └── Scene.tsx
│
├── scenes/
│   ├── Rocket.tsx
│   ├── Roulette.tsx
│   ├── Mines.tsx
│   └── Dice.tsx
│
└── tests/
    └── fair.test.ts
```

---

# Этап 2. Агент 1 — Конфигурация проекта

## Файл: `package.json`

Используем совместимые основные поколения React 18, Next.js 14 и React Three Fiber 8.

```json
{
  "name": "neon-orbit",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "setup": "npm install && prisma generate && prisma db push",
    "dev": "tsx server/index.ts",
    "build": "prisma generate && next build",
    "start": "cross-env NODE_ENV=production tsx server/index.ts",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "check": "npm run typecheck && npm run test && npm run build",
    "db:studio": "prisma studio",
    "db:migrate": "prisma migrate dev",
    "db:push": "prisma db push"
  },
  "dependencies": {
    "@noble/hashes": "^1.8.0",
    "@prisma/client": "6.7.0",
    "@react-three/drei": "^9.122.0",
    "@react-three/fiber": "^8.18.0",
    "@react-three/postprocessing": "2.19.1",
    "cross-env": "^7.0.3",
    "express": "^4.21.2",
    "lucide-react": "^0.468.0",
    "next": "^14.2.35",
    "postprocessing": "^6.36.4",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "socket.io": "^4.8.1",
    "socket.io-client": "^4.8.1",
    "three": "0.172.0",
    "tsx": "^4.19.3",
    "zustand": "^5.0.3",
    "zod": "^3.24.2"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^22.13.0",
    "@types/react": "^18.3.18",
    "@types/react-dom": "^18.3.5",
    "@types/three": "^0.172.0",
    "autoprefixer": "^10.4.21",
    "postcss": "^8.5.3",
    "prisma": "6.7.0",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.8.2",
    "vitest": "^3.0.9"
  }
}
```

## Файл: `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts"
  ],
  "exclude": ["node_modules"]
}
```

## Файл: `next-env.d.ts`

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

## Файл: `next.config.mjs`

```js
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["three"]
};

export default nextConfig;
```

## Файл: `postcss.config.mjs`

```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {}
  }
};
```

## Файл: `tailwind.config.ts`

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./client/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./scenes/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        space: "#070b14",
        panel: "#101827",
        neon: "#48f6be",
        plasma: "#9277ff"
      }
    }
  },
  plugins: []
};

export default config;
```

## Файл: `.env`

```dotenv
DATABASE_URL="file:./neon.db"
PORT=3000
HOST=127.0.0.1
```

## Файл: `.gitignore`

```gitignore
node_modules/
.next/
coverage/
*.tsbuildinfo
*.log
.env.local

prisma/*.db
prisma/*.db-journal
prisma/*.db-shm
prisma/*.db-wal
```

---

# Этап 3. Агент 1 — Общие контракты

## Файл: `shared/contracts.ts`

```ts
export const GAMES = [
  "CRASH",
  "ROULETTE",
  "MINES",
  "DICE"
] as const;

export type Game = typeof GAMES[number];

export type CrashPhase =
  | "WAITING"
  | "FLYING"
  | "CRASHED";

export type RouletteKind =
  | "straight"
  | "red"
  | "black"
  | "even"
  | "odd"
  | "dozen"
  | "column";

export interface RouletteChoice {
  kind: RouletteKind;
  value?: number;
}

export interface CrashState {
  roundId: string;
  phase: CrashPhase;
  multiplier: number;
  startsAt: number;
  serverTime: number;
  commitment: string;
  clientSeed: string;
  nonce: number;
  history: {
    id: string;
    multiplier: number;
  }[];
}

export interface BetView {
  id: string;
  roundId: string;
  game: Game;
  amount: number;
  payout: number;
  multiplier: number;
  status: string;
  outcome: number | null;
}

export interface MineView {
  roundId: string;
  mines: number;
  amount: number;
  opened: number[];
  multiplier: number;
}

export interface Player {
  id: string;
  name: string;
  balance: number;
  clientSeed: string;
  commitment: string;
  nonce: number;
  faucetAt: number;
  crashBet: BetView | null;
  mine: MineView | null;
  history: BetView[];
}

export interface ChatMessage {
  id: string;
  name: string;
  text: string;
  time: number;
}

export interface LiveBet {
  name: string;
  game: Game;
  amount: number;
  payout: number;
  multiplier: number;
}

export interface FairProof {
  id: string;
  game: Game;
  commitment: string;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  outcome: number;
  mines?: number[];
  mineCount?: number;
}

export type Action =
  | {
      type: "crash";
      amount: number;
      roundId: string;
      autoCashout: number;
    }
  | {
      type: "cashout";
      roundId: string;
    }
  | {
      type: "roulette";
      amount: number;
      nonce: number;
      choice: RouletteChoice;
    }
  | {
      type: "dice";
      amount: number;
      nonce: number;
      face: number;
    }
  | {
      type: "mines";
      amount: number;
      nonce: number;
      mines: number;
    }
  | {
      type: "reveal";
      roundId: string;
      cell: number;
      revision: number;
    }
  | {
      type: "collect";
      roundId: string;
    }
  | {
      type: "faucet";
    }
  | {
      type: "seed";
      seed: string;
    };

export type Reply<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface ServerEvents {
  "player:state": (state: Player) => void;
  "crash:tick": (state: CrashState) => void;
  "crash:boom": (state: CrashState) => void;
  "roulette:spin": (bet: BetView) => void;
  "chat:message": (message: ChatMessage) => void;
  "chat:history": (messages: ChatMessage[]) => void;
  "live:bet": (bet: LiveBet) => void;
  "server:error": (message: string) => void;
}

export interface ClientEvents {
  "bet:place": (
    action: Action,
    ack: (result: Reply<Player>) => void
  ) => void;

  "fair:verify": (
    roundId: string,
    ack: (result: Reply<FairProof>) => void
  ) => void;

  "chat:send": (text: string) => void;
  "player:sync": () => void;
}

export const MIN_BET = 10;
export const MAX_BET = 100_000;
export const INITIAL_BALANCE = 1_000_000;
export const FAUCET_AMOUNT = 100_000;
export const FAUCET_COOLDOWN = 60_000;

export function credits(value: number): string {
  return (value / 100).toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function multiplier(value: number): string {
  return `${(value / 100).toFixed(2)}×`;
}
```

### Контракты Socket.IO

| Событие | Направление | Назначение |
|---|---|---|
| `player:state` | Server → Client | Актуальное состояние игрока |
| `player:sync` | Client → Server | Запрос повторной синхронизации |
| `bet:place` | Client → Server | Игровая операция |
| `crash:tick` | Server → All | Состояние Crash |
| `crash:boom` | Server → All | Завершение полёта |
| `roulette:spin` | Server → Client | Результат вращения |
| `fair:verify` | Client → Server | Получение раскрытого Server Seed |
| `chat:send` | Client → Server | Сообщение чата |
| `chat:message` | Server → All | Рассылка сообщения |
| `live:bet` | Server → All | Лента результатов |

---

# Этап 4. Агент 1 — Provably Fair RNG

## Математическая модель

Перед раундом сервер генерирует 256-битный секрет:

```text
ServerSeed = randomBytes(32)
Commitment = SHA256(ServerSeed)
```

Игрок получает только `Commitment`.

Результат вычисляется из:

```text
SHA256(
  JSON.stringify([
    ServerSeed,
    ClientSeed,
    Nonce,
    Game,
    Counter
  ])
)
```

После завершения раунда Server Seed раскрывается, и клиент самостоятельно пересчитывает результат.

Для дискретного распределения используется rejection sampling, чтобы исключить modulo bias.

### Коэффициенты

| Игра | Математическая модель |
|---|---|
| Crash | Обратное распределение с параметром 0.99 |
| Roulette Straight | 36×, вероятность 1/37 |
| Roulette Color | 2×, вероятность 18/37 |
| Roulette Dozen | 3×, вероятность 12/37 |
| Roulette Column | 3×, вероятность 12/37 |
| Dice | 5.94×, вероятность 1/6 |
| Mines | `0.99 / P(успешное открытие)` |

Коэффициенты включают первоначальную ставку.

## Файл: `shared/fair.ts`

```ts
import { sha256 } from "@noble/hashes/sha256";
import {
  bytesToHex,
  utf8ToBytes
} from "@noble/hashes/utils";

import type {
  FairProof,
  Game,
  RouletteChoice
} from "./contracts";

export interface Seed {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}

export const WHEEL = [
  0, 32, 15, 19, 4, 21, 2, 25,
  17, 34, 6, 27, 13, 36, 11,
  30, 8, 23, 10, 5, 24, 16,
  33, 1, 20, 14, 31, 9, 22,
  18, 29, 7, 28, 12, 35, 3, 26
] as const;

export const RED = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18,
  19, 21, 23, 25, 27, 30, 32, 34, 36
]);

export function hash(text: string): string {
  return bytesToHex(sha256(utf8ToBytes(text)));
}

export function digest(
  seed: Seed,
  game: Game,
  counter = 0
): string {
  return hash(
    JSON.stringify([
      seed.serverSeed,
      seed.clientSeed,
      seed.nonce,
      game,
      counter
    ])
  );
}

function randomStream(seed: Seed, game: Game) {
  let counter = 0;

  return (size: number): number => {
    if (!Number.isInteger(size) || size <= 0 || size > 2 ** 32) {
      throw new Error("Недопустимый диапазон RNG");
    }

    const limit = Math.floor(2 ** 32 / size) * size;

    while (true) {
      const hex = digest(seed, game, counter++);
      const value = Number.parseInt(hex.slice(0, 8), 16);

      if (value < limit) {
        return value % size;
      }
    }
  };
}

export function rouletteNumber(seed: Seed): number {
  return randomStream(seed, "ROULETTE")(37);
}

export function diceNumber(seed: Seed): number {
  return randomStream(seed, "DICE")(6) + 1;
}

export function crashPoint(seed: Seed): number {
  const hex = digest(seed, "CRASH").slice(0, 13);
  const n = BigInt(`0x${hex}`);
  const scale = 1n << 52n;

  const result = Number(
    (99n * scale) / (scale - n)
  );

  return Math.max(100, Math.min(100_000, result));
}

export function minePositions(
  seed: Seed,
  mines: number
): number[] {
  if (!Number.isInteger(mines) || mines < 1 || mines > 24) {
    throw new Error("Количество мин должно быть от 1 до 24");
  }

  const random = randomStream(seed, "MINES");
  const values = Array.from({ length: 25 }, (_, i) => i);

  for (let i = 24; i > 0; i--) {
    const j = random(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }

  return values.slice(0, mines).sort((a, b) => a - b);
}

export function mineMultiplier(
  mines: number,
  opened: number
): number {
  if (
    !Number.isInteger(mines) ||
    !Number.isInteger(opened) ||
    mines < 1 ||
    mines > 24 ||
    opened < 0 ||
    opened > 25 - mines
  ) {
    throw new Error("Некорректное состояние Mines");
  }

  if (opened === 0) return 100;

  let numerator = 99n;
  let denominator = 1n;

  for (let i = 0; i < opened; i++) {
    numerator *= BigInt(25 - i);
    denominator *= BigInt(25 - mines - i);
  }

  return Number(numerator / denominator);
}

export function rouletteMultiplier(
  choice: RouletteChoice,
  result: number
): number {
  if (!Number.isInteger(result) || result < 0 || result > 36) {
    throw new Error("Некорректный сектор");
  }

  if (choice.kind === "straight") {
    return choice.value === result ? 3600 : 0;
  }

  if (result === 0) return 0;

  switch (choice.kind) {
    case "red":
      return RED.has(result) ? 200 : 0;

    case "black":
      return RED.has(result) ? 0 : 200;

    case "even":
      return result % 2 === 0 ? 200 : 0;

    case "odd":
      return result % 2 === 1 ? 200 : 0;

    case "dozen":
      return Math.ceil(result / 12) === choice.value
        ? 300
        : 0;

    case "column":
      return ((result - 1) % 3) + 1 === choice.value
        ? 300
        : 0;

    default:
      return 0;
  }
}

export function payout(
  amount: number,
  multiplier: number
): number {
  if (
    !Number.isSafeInteger(amount) ||
    !Number.isSafeInteger(multiplier) ||
    amount < 0 ||
    multiplier < 0
  ) {
    throw new Error("Некорректные параметры выплаты");
  }

  const value = BigInt(amount) * BigInt(multiplier) / 100n;

  if (value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Превышен лимит расчёта");
  }

  return Number(value);
}

export function verifyProof(proof: FairProof): boolean {
  if (hash(proof.serverSeed) !== proof.commitment) {
    return false;
  }

  switch (proof.game) {
    case "CRASH":
      return crashPoint(proof) === proof.outcome;

    case "ROULETTE":
      return rouletteNumber(proof) === proof.outcome;

    case "DICE":
      return diceNumber(proof) === proof.outcome;

    case "MINES": {
      if (!proof.mineCount || !proof.mines) {
        return false;
      }

      return JSON.stringify(
        minePositions(proof, proof.mineCount)
      ) === JSON.stringify(proof.mines);
    }
  }
}
```

**Граница гарантии Provably Fair:** проверка доказывает соответствие результата заранее опубликованному хэшу и алгоритму. Она сама по себе не доказывает, что оператор не перебирал Server Seed перед публикацией, и не гарантирует доступность сервера.

---

# Этап 5. Агент 2 — Backend & Game Engine Engineer

## 5.1. Схема базы данных

Для денежных значений используется `BigInt`. Это позволяет избежать переполнения 32-битного `Int` при высоких коэффициентах Mines.

## Файл: `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model User {
  id          String        @id @default(cuid())
  tokenHash   String        @unique
  name        String

  balance     BigInt        @default(1000000)

  clientSeed  String
  serverSeed  String
  nonce       Int           @default(0)

  faucetAt    DateTime?
  createdAt   DateTime      @default(now())

  bets         Bet[]
  transactions Transaction[]
}

model GameRound {
  id          String    @id @default(cuid())
  game        String
  status      String

  serverSeed  String
  clientSeed  String
  commitment  String
  nonce       Int

  outcome     Int?
  data        String    @default("{}")

  createdAt   DateTime  @default(now())
  finishedAt  DateTime?

  bets        Bet[]

  @@index([game, status])
}

model Bet {
  id          String    @id @default(cuid())

  userId      String
  user        User      @relation(fields: [userId], references: [id])

  roundId     String
  round       GameRound @relation(fields: [roundId], references: [id])

  amount      BigInt
  payout      BigInt    @default(0)

  multiplier  Int       @default(0)
  autoCashout Int       @default(0)

  status      String    @default("ACTIVE")
  details     String    @default("{}")

  createdAt   DateTime  @default(now())
  settledAt   DateTime?

  transactions Transaction[]

  @@unique([userId, roundId])
  @@index([userId, status])
  @@index([roundId, status])
}

model Transaction {
  id          String   @id @default(cuid())

  userId      String
  user        User     @relation(fields: [userId], references: [id])

  betId       String?
  bet         Bet?     @relation(fields: [betId], references: [id])

  kind        String
  delta       BigInt
  balance     BigInt

  createdAt   DateTime @default(now())

  @@unique([betId, kind])
  @@index([userId, createdAt])
}
```

---

## 5.2. Транзакционный слой

### Стратегия защиты от гонок

Для локального SQLite-приложения применяется комбинация:

1. Последовательной очереди игровых операций.
2. Prisma interactive transactions.
3. Условного списания `balance >= amount`.
4. Условного изменения статуса `ACTIVE → WON/LOST`.
5. Уникального ограничения `userId + roundId`.
6. Проверки nonce.

Очередь рассчитана на один серверный Node.js-процесс.

## Файл: `server/database.ts`

```ts
import {
  PrismaClient,
  Prisma,
  type Bet,
  type GameRound
} from "@prisma/client";

import { randomBytes } from "node:crypto";

import {
  type BetView,
  type Game,
  type Player,
  INITIAL_BALANCE,
  MIN_BET,
  MAX_BET
} from "../shared/contracts";

import {
  hash,
  mineMultiplier
} from "../shared/fair";

export const db = new PrismaClient();

export type Tx = Prisma.TransactionClient;

let queue: Promise<unknown> = Promise.resolve();

export function serial<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task, task);

  queue = result.then(
    () => undefined,
    () => undefined
  );

  return result;
}

export function secret(): string {
  return randomBytes(32).toString("hex");
}

export function money(value: bigint): number {
  const n = Number(value);

  if (!Number.isSafeInteger(n)) {
    throw new Error("Баланс превышает точность клиента");
  }

  return n;
}

export async function getUser(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new Error("Некорректный токен");
  }

  const tokenHash = hash(token);

  return db.user.upsert({
    where: { tokenHash },
    update: {},
    create: {
      tokenHash,
      name: `Pilot-${tokenHash.slice(0, 6)}`,
      serverSeed: secret(),
      clientSeed: secret().slice(0, 16),
      balance: BigInt(INITIAL_BALANCE),
      transactions: {
        create: {
          kind: "INITIAL",
          delta: BigInt(INITIAL_BALANCE),
          balance: BigInt(INITIAL_BALANCE)
        }
      }
    }
  });
}

export async function changeBalance(
  tx: Tx,
  userId: string,
  delta: number,
  kind: string,
  betId?: string
) {
  if (!Number.isSafeInteger(delta) || delta === 0) {
    throw new Error("Недопустимая сумма операции");
  }

  const updated = await tx.user.updateMany({
    where: {
      id: userId,
      ...(delta < 0
        ? { balance: { gte: BigInt(-delta) } }
        : {
            balance: {
              lte: BigInt(Number.MAX_SAFE_INTEGER - delta)
            }
          })
    },
    data: {
      balance: { increment: BigInt(delta) }
    }
  });

  if (updated.count !== 1) {
    throw new Error(
      delta < 0
        ? "Недостаточно демо-кредитов"
        : "Достигнут лимит баланса"
    );
  }

  const user = await tx.user.findUniqueOrThrow({
    where: { id: userId }
  });

  await tx.transaction.create({
    data: {
      userId,
      betId,
      kind,
      delta: BigInt(delta),
      balance: user.balance
    }
  });

  return user.balance;
}

export async function createBet(
  tx: Tx,
  userId: string,
  roundId: string,
  amount: number,
  details: object = {},
  autoCashout = 0
) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < MIN_BET ||
    amount > MAX_BET
  ) {
    throw new Error("Недопустимый размер ставки");
  }

  const bet = await tx.bet.create({
    data: {
      userId,
      roundId,
      amount: BigInt(amount),
      autoCashout,
      details: JSON.stringify(details)
    }
  });

  await changeBalance(
    tx,
    userId,
    -amount,
    "STAKE",
    bet.id
  );

  return bet;
}

export async function settle(
  tx: Tx,
  bet: Bet,
  value: number,
  multi: number,
  status = value > 0 ? "WON" : "LOST"
) {
  const updated = await tx.bet.updateMany({
    where: {
      id: bet.id,
      status: "ACTIVE"
    },
    data: {
      payout: BigInt(value),
      multiplier: multi,
      settledAt: new Date(),
      status
    }
  });

  if (updated.count !== 1) {
    throw new Error("Ставка уже рассчитана");
  }

  if (value > 0) {
    await changeBalance(
      tx,
      bet.userId,
      value,
      status === "REFUNDED" ? "REFUND" : "PAYOUT",
      bet.id
    );
  }
}

export function view(
  bet: Bet & { round: GameRound }
): BetView {
  return {
    id: bet.id,
    roundId: bet.roundId,
    game: bet.round.game as Game,
    amount: money(bet.amount),
    payout: money(bet.payout),
    multiplier: bet.multiplier,
    status: bet.status,
    outcome:
      bet.round.status === "FINISHED"
        ? bet.round.outcome
        : null
  };
}

export interface MineData {
  mines: number;
  positions: number[];
  opened: number[];
}

export async function playerState(
  userId: string
): Promise<Player> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId }
  });

  const active = await db.bet.findMany({
    where: { userId, status: "ACTIVE" },
    include: { round: true }
  });

  const history = await db.bet.findMany({
    where: {
      userId,
      status: { not: "ACTIVE" }
    },
    include: { round: true },
    orderBy: { createdAt: "desc" },
    take: 30
  });

  const crash = active.find(
    b => b.round.game === "CRASH"
  );

  const mine = active.find(
    b => b.round.game === "MINES"
  );

  const data: MineData | null = mine
    ? JSON.parse(mine.round.data)
    : null;

  return {
    id: user.id,
    name: user.name,
    balance: money(user.balance),
    nonce: user.nonce,
    commitment: hash(user.serverSeed),
    clientSeed: user.clientSeed,
    faucetAt: user.faucetAt?.getTime() ?? 0,
    crashBet: crash ? view(crash) : null,

    mine: mine && data
      ? {
          roundId: mine.roundId,
          mines: data.mines,
          amount: money(mine.amount),
          opened: data.opened,
          multiplier: mineMultiplier(
            data.mines,
            data.opened.length
          )
        }
      : null,

    history: history.map(view)
  };
}
```

---

# Этап 6. Агент 2 — Roulette, Mines, Dice и Faucet

## Файл: `server/games.ts`

```ts
import { z } from "zod";

import {
  db,
  secret,
  settle,
  changeBalance,
  createBet,
  money,
  type MineData
} from "./database";

import {
  hash,
  rouletteNumber,
  rouletteMultiplier,
  diceNumber,
  minePositions,
  mineMultiplier,
  payout
} from "../shared/fair";

import {
  MIN_BET,
  MAX_BET,
  FAUCET_AMOUNT,
  FAUCET_COOLDOWN,
  type Action,
  type FairProof,
  type Game
} from "../shared/contracts";

const amount = z.number().int().min(MIN_BET).max(MAX_BET);
const nonce = z.number().int().nonnegative();
const roundId = z.string().min(1).max(80);

const choice = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("straight"),
    value: z.number().int().min(0).max(36)
  }),
  z.object({
    kind: z.literal("dozen"),
    value: z.number().int().min(1).max(3)
  }),
  z.object({
    kind: z.literal("column"),
    value: z.number().int().min(1).max(3)
  }),
  z.object({ kind: z.literal("red") }),
  z.object({ kind: z.literal("black") }),
  z.object({ kind: z.literal("even") }),
  z.object({ kind: z.literal("odd") })
]);

export const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("crash"),
    amount,
    roundId,
    autoCashout: z.number().int().refine(
      value => value === 0 ||
        (value >= 101 && value <= 100_000)
    )
  }),

  z.object({
    type: z.literal("cashout"),
    roundId
  }),

  z.object({
    type: z.literal("roulette"),
    amount,
    nonce,
    choice
  }),

  z.object({
    type: z.literal("dice"),
    amount,
    nonce,
    face: z.number().int().min(1).max(6)
  }),

  z.object({
    type: z.literal("mines"),
    amount,
    nonce,
    mines: z.number().int().min(1).max(24)
  }),

  z.object({
    type: z.literal("reveal"),
    roundId,
    cell: z.number().int().min(0).max(24),
    revision: z.number().int().min(0).max(24)
  }),

  z.object({
    type: z.literal("collect"),
    roundId
  }),

  z.object({
    type: z.literal("faucet")
  }),

  z.object({
    type: z.literal("seed"),
    seed: z.string().trim().min(1).max(64)
  })
]);

type PersonalAction = Exclude<
  Action,
  { type: "crash" } | { type: "cashout" }
>;

export async function personalGame(
  userId: string,
  action: PersonalAction
): Promise<void> {
  await db.$transaction(async tx => {
    const user = await tx.user.findUniqueOrThrow({
      where: { id: userId }
    });

    if (action.type === "seed") {
      await tx.user.update({
        where: { id: userId },
        data: { clientSeed: action.seed }
      });

      return;
    }

    if (action.type === "faucet") {
      const now = Date.now();
      const last = user.faucetAt?.getTime() ?? 0;

      if (now - last < FAUCET_COOLDOWN) {
        throw new Error("Кран восстанавливается 60 секунд");
      }

      await tx.user.update({
        where: { id: userId },
        data: { faucetAt: new Date(now) }
      });

      await changeBalance(
        tx,
        userId,
        FAUCET_AMOUNT,
        "FAUCET"
      );

      return;
    }

    if (action.type === "reveal" || action.type === "collect") {
      const bet = await tx.bet.findFirst({
        where: {
          userId,
          roundId: action.roundId,
          status: "ACTIVE",
          round: {
            game: "MINES",
            status: "ACTIVE"
          }
        },
        include: { round: true }
      });

      if (!bet) {
        throw new Error("Партия завершена или не найдена");
      }

      const data: MineData = JSON.parse(bet.round.data);

      let finished = action.type === "collect";
      let exploded = false;

      if (action.type === "collect" && !data.opened.length) {
        throw new Error("Сначала откройте безопасную клетку");
      }

      if (action.type === "reveal") {
        if (data.opened.length !== action.revision) {
          throw new Error("Состояние поля изменилось");
        }

        if (data.opened.includes(action.cell)) {
          throw new Error("Клетка уже открыта");
        }

        exploded = data.positions.includes(action.cell);

        if (!exploded) {
          data.opened.push(action.cell);
        }

        finished =
          exploded ||
          data.opened.length === 25 - data.mines;
      }

      const multi = exploded
        ? 0
        : mineMultiplier(data.mines, data.opened.length);

      await tx.gameRound.update({
        where: { id: bet.roundId },
        data: {
          data: JSON.stringify(data),
          status: finished ? "FINISHED" : "ACTIVE",
          outcome: finished
            ? exploded ? -1 : data.opened.length
            : null,
          finishedAt: finished ? new Date() : null
        }
      });

      if (finished) {
        await settle(
          tx,
          bet,
          payout(money(bet.amount), multi),
          multi
        );
      }

      return;
    }

    if (user.nonce !== action.nonce) {
      throw new Error("Ставка устарела или уже обработана");
    }

    if (action.type === "mines") {
      const existing = await tx.bet.findFirst({
        where: {
          userId,
          status: "ACTIVE",
          round: { game: "MINES" }
        }
      });

      if (existing) {
        throw new Error("Сначала завершите текущую партию");
      }
    }

    const seed = {
      serverSeed: user.serverSeed,
      clientSeed: user.clientSeed,
      nonce: user.nonce
    };

    const game: Game =
      action.type === "roulette"
        ? "ROULETTE"
        : action.type === "dice"
          ? "DICE"
          : "MINES";

    let outcome: number | null = null;
    let multi = 0;
    let data: object = {};

    if (action.type === "roulette") {
      outcome = rouletteNumber(seed);
      multi = rouletteMultiplier(action.choice, outcome);
    }

    if (action.type === "dice") {
      outcome = diceNumber(seed);
      multi = outcome === action.face ? 594 : 0;
    }

    if (action.type === "mines") {
      data = {
        mines: action.mines,
        positions: minePositions(seed, action.mines),
        opened: []
      };
    }

    const instant = action.type !== "mines";

    const round = await tx.gameRound.create({
      data: {
        game,
        ...seed,
        commitment: hash(seed.serverSeed),
        status: instant ? "FINISHED" : "ACTIVE",
        outcome,
        data: JSON.stringify(data),
        finishedAt: instant ? new Date() : null
      }
    });

    const bet = await createBet(
      tx,
      userId,
      round.id,
      action.amount,
      action
    );

    if (instant) {
      await settle(
        tx,
        bet,
        payout(action.amount, multi),
        multi
      );
    }

    const rotated = await tx.user.updateMany({
      where: {
        id: userId,
        nonce: action.nonce
      },
      data: {
        nonce: { increment: 1 },
        serverSeed: secret()
      }
    });

    if (rotated.count !== 1) {
      throw new Error("Обнаружена повторная операция");
    }
  });
}

export async function getProof(
  userId: string,
  id: string
): Promise<FairProof> {
  if (typeof id !== "string" || id.length > 80) {
    throw new Error("Некорректный ID");
  }

  const round = await db.gameRound.findFirst({
    where: {
      id,
      status: "FINISHED",
      OR: [
        { game: "CRASH" },
        { bets: { some: { userId } } }
      ]
    }
  });

  if (!round || round.outcome === null) {
    throw new Error("Раунд не завершён или недоступен");
  }

  const proof: FairProof = {
    id: round.id,
    game: round.game as Game,
    commitment: round.commitment,
    serverSeed: round.serverSeed,
    clientSeed: round.clientSeed,
    nonce: round.nonce,
    outcome: round.outcome
  };

  if (round.game === "MINES") {
    const data: MineData = JSON.parse(round.data);

    proof.mines = data.positions;
    proof.mineCount = data.mines;
  }

  return proof;
}
```

---

# Этап 7. Агент 2 — Crash Engine

## Состояния раунда

```text
          5 секунд
    ┌──────────────────┐
    │                  ▼
 WAITING ──────────► FLYING
    ▲                  │
    │                  │ multiplier >= crashPoint
    │                  ▼
    └────────────── CRASHED
         3 секунды
```

Рост множителя:

```text
M(t) = floor(100 × exp(0.085 × t))
```

Сервер рассчитывает коэффициент по прошедшему времени, а не по числу кадров.

Если между двумя тиками пройдена граница авто-вывода и точка взрыва, автоматическая выплата производится при условии:

```text
autoCashout < crashPoint
```

## Файл: `server/crash.ts`

```ts
import type { Action, CrashState } from "../shared/contracts";

import {
  db,
  createBet,
  settle,
  money,
  secret,
  serial
} from "./database";

import {
  hash,
  crashPoint,
  payout
} from "../shared/fair";

type CrashAction = Extract<
  Action,
  { type: "crash" } | { type: "cashout" }
>;

export class CrashEngine {
  private phase: CrashState["phase"] = "WAITING";

  private roundId = "";
  private commitment = "";
  private nonce = 0;
  private point = 100;
  private startsAt = 0;
  private endedAt = 0;
  private multi = 100;
  private pending = false;

  private history: CrashState["history"] = [];

  private readonly auto = new Map<string, number>();

  constructor(
    private broadcast: (
      state: CrashState,
      boom: boolean
    ) => void,

    private changed: (
      users: string[]
    ) => Promise<void>
  ) {}

  snapshot(): CrashState {
    return {
      roundId: this.roundId,
      phase: this.phase,
      multiplier: this.multi,
      startsAt: this.startsAt,
      commitment: this.commitment,
      clientSeed: "NEON-ORBIT-PUBLIC",
      nonce: this.nonce,
      serverTime: Date.now(),
      history: this.history.slice()
    };
  }

  private current(now: number): number {
    const seconds = Math.max(
      0,
      (now - this.startsAt) / 1000
    );

    return Math.min(
      100_000,
      Math.floor(100 * Math.exp(0.085 * seconds))
    );
  }

  private async newRound() {
    const serverSeed = secret();
    const clientSeed = "NEON-ORBIT-PUBLIC";

    const nonce = this.nonce + 1;

    const round = await db.gameRound.create({
      data: {
        game: "CRASH",
        status: "ACTIVE",
        serverSeed,
        clientSeed,
        nonce,
        commitment: hash(serverSeed)
      }
    });

    this.nonce = nonce;
    this.roundId = round.id;
    this.commitment = round.commitment;
    this.point = crashPoint({
      serverSeed,
      clientSeed,
      nonce
    });

    this.phase = "WAITING";
    this.multi = 100;
    this.startsAt = Date.now() + 5000;
    this.auto.clear();
  }

  async start() {
    await db.$transaction(async tx => {
      const interrupted = await tx.bet.findMany({
        where: {
          status: "ACTIVE",
          round: { game: "CRASH" }
        }
      });

      for (const bet of interrupted) {
        await settle(
          tx,
          bet,
          money(bet.amount),
          100,
          "REFUNDED"
        );
      }

      await tx.gameRound.updateMany({
        where: {
          game: "CRASH",
          status: "ACTIVE"
        },
        data: {
          status: "CANCELLED",
          finishedAt: new Date()
        }
      });
    });

    const previous = await db.gameRound.findMany({
      where: {
        game: "CRASH",
        status: "FINISHED"
      },
      orderBy: { createdAt: "desc" },
      take: 15
    });

    this.history = previous.map(round => ({
      id: round.id,
      multiplier: round.outcome ?? 100
    }));

    const last = await db.gameRound.aggregate({
      where: { game: "CRASH" },
      _max: { nonce: true }
    });

    this.nonce = last._max.nonce ?? 0;

    await this.newRound();

    setInterval(() => {
      if (this.pending) return;

      this.pending = true;

      void serial(() => this.tick())
        .catch(console.error)
        .finally(() => {
          this.pending = false;
        });
    }, 50);
  }

  async handle(
    userId: string,
    action: CrashAction
  ) {
    await this.tick();

    if (action.roundId !== this.roundId) {
      throw new Error("Раунд уже сменился");
    }

    if (action.type === "crash") {
      if (
        this.phase !== "WAITING" ||
        Date.now() >= this.startsAt
      ) {
        throw new Error("Приём ставок закрыт");
      }

      await db.$transaction(async tx => {
        const existing = await tx.bet.findUnique({
          where: {
            userId_roundId: {
              userId,
              roundId: this.roundId
            }
          }
        });

        if (existing) {
          throw new Error("Ставка уже принята");
        }

        await createBet(
          tx,
          userId,
          this.roundId,
          action.amount,
          {},
          action.autoCashout
        );
      });

      if (action.autoCashout > 0) {
        this.auto.set(userId, action.autoCashout);
      }

      return;
    }

    const current = this.current(Date.now());

    if (
      this.phase !== "FLYING" ||
      current >= this.point
    ) {
      throw new Error("Кэшаут уже недоступен");
    }

    await db.$transaction(async tx => {
      const bet = await tx.bet.findFirst({
        where: {
          userId,
          roundId: this.roundId,
          status: "ACTIVE"
        }
      });

      if (!bet) {
        throw new Error("Нет активной ставки");
      }

      const effective =
        bet.autoCashout > 0 && bet.autoCashout <= current
          ? bet.autoCashout
          : current;

      await settle(
        tx,
        bet,
        payout(money(bet.amount), effective),
        effective
      );
    });

    this.auto.delete(userId);
  }

  private async tick() {
    const now = Date.now();

    if (this.phase === "CRASHED") {
      if (now - this.endedAt >= 3000) {
        await this.newRound();
      }

      this.broadcast(this.snapshot(), false);
      return;
    }

    if (this.phase === "WAITING") {
      if (now < this.startsAt) {
        this.broadcast(this.snapshot(), false);
        return;
      }

      this.phase = "FLYING";
    }

    const current = this.current(now);
    const boom = current >= this.point;

    const due = [...this.auto].filter(
      ([, target]) =>
        target <= current && target < this.point
    );

    const changed = new Set<string>();

    if (due.length || boom) {
      await db.$transaction(async tx => {
        for (const [userId, target] of due) {
          const bet = await tx.bet.findFirst({
            where: {
              userId,
              roundId: this.roundId,
              status: "ACTIVE"
            }
          });

          if (bet) {
            await settle(
              tx,
              bet,
              payout(money(bet.amount), target),
              target
            );

            changed.add(userId);
          }
        }

        if (boom) {
          const active = await tx.bet.findMany({
            where: {
              roundId: this.roundId,
              status: "ACTIVE"
            }
          });

          for (const bet of active) {
            await settle(tx, bet, 0, 0);
            changed.add(bet.userId);
          }

          await tx.gameRound.update({
            where: { id: this.roundId },
            data: {
              status: "FINISHED",
              outcome: this.point,
              finishedAt: new Date()
            }
          });
        }
      });

      for (const [userId] of due) {
        this.auto.delete(userId);
      }
    }

    this.multi = Math.min(current, this.point);

    if (boom) {
      this.phase = "CRASHED";
      this.endedAt = now;

      this.history = [
        {
          id: this.roundId,
          multiplier: this.point
        },
        ...this.history
      ].slice(0, 15);

      this.auto.clear();
    }

    this.broadcast(this.snapshot(), boom);

    if (changed.size) {
      await this.changed([...changed]);
    }
  }
}
```

---

# Этап 8. Агент 2 — HTTP и Socket.IO Server

## Файл: `server/index.ts`

```ts
import express from "express";
import next from "next";

import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

import { Server } from "socket.io";
import { ZodError } from "zod";

import {
  type ServerEvents,
  type ClientEvents,
  type ChatMessage,
  type Player
} from "../shared/contracts";

import {
  getUser,
  playerState,
  serial,
  db
} from "./database";

import {
  actionSchema,
  personalGame,
  getProof
} from "./games";

import { CrashEngine } from "./crash";

interface SocketData {
  userId: string;
  name: string;
}

function message(error: unknown): string {
  if (error instanceof ZodError) {
    return "Некорректные параметры запроса";
  }

  if (error instanceof Error) {
    if (
      error.message.includes("Prisma") ||
      error.message.includes("Unique constraint")
    ) {
      return "Операция уже выполнена или недоступна";
    }

    return error.message;
  }

  return "Внутренняя ошибка";
}

async function main() {
  const dev = process.env.NODE_ENV !== "production";

  const application = next({ dev });

  await application.prepare();

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? "127.0.0.1";

  const app = express();
  const http = createServer(app);

  const io = new Server<
    ClientEvents,
    ServerEvents,
    Record<string, never>,
    SocketData
  >(http, {
    maxHttpBufferSize: 16_384,

    allowRequest(req, callback) {
      const origin = req.headers.origin;

      if (!origin) {
        callback(null, true);
        return;
      }

      try {
        const parsed = new URL(origin);

        callback(
          null,
          parsed.host === req.headers.host &&
          ["localhost", "127.0.0.1"].includes(parsed.hostname)
        );
      } catch {
        callback(null, false);
      }
    }
  });

  const chat: ChatMessage[] = [];

  const published = new Set<string>();

  function publish(player: Player) {
    const bet = player.history[0];

    if (
      !bet ||
      published.has(bet.id) ||
      bet.status !== "WON"
    ) {
      return;
    }

    published.add(bet.id);

    if (published.size > 1000) {
      const first = published.values().next().value;

      if (first) published.delete(first);
    }

    io.emit("live:bet", {
      name: player.name,
      game: bet.game,
      amount: bet.amount,
      payout: bet.payout,
      multiplier: bet.multiplier
    });
  }

  async function sync(userId: string, live = false) {
    const player = await playerState(userId);

    io.to(userId).emit("player:state", player);

    if (live) publish(player);

    return player;
  }

  const crash = new CrashEngine(
    (state, boom) => {
      io.emit("crash:tick", state);

      if (boom) {
        io.emit("crash:boom", state);
      }
    },

    async users => {
      for (const id of users) {
        await sync(id, true);
      }
    }
  );

  await crash.start();

  io.use((socket, done) => {
    const token = socket.handshake.auth.token;

    if (typeof token !== "string") {
      done(new Error("Отсутствует токен"));
      return;
    }

    void serial(() => getUser(token))
      .then(user => {
        socket.data.userId = user.id;
        socket.data.name = user.name;
        done();
      })
      .catch(() => done(new Error("Ошибка авторизации")));
  });

  io.on("connection", socket => {
    const userId = socket.data.userId;

    void socket.join(userId);

    let lastChat = 0;
    let count = 0;
    let windowStart = Date.now();

    function allowed() {
      const now = Date.now();

      if (now - windowStart >= 1000) {
        count = 0;
        windowStart = now;
      }

      count++;
      return count <= 20;
    }

    socket.emit("crash:tick", crash.snapshot());
    socket.emit("chat:history", chat);

    void serial(() => sync(userId)).catch(console.error);

    socket.on("player:sync", () => {
      if (!allowed()) return;

      void serial(() => sync(userId)).catch(console.error);
    });

    socket.on("bet:place", (raw, ack) => {
      if (typeof ack !== "function") return;

      if (!allowed()) {
        ack({ ok: false, error: "Слишком много запросов" });
        return;
      }

      void serial(async () => {
        const action = actionSchema.parse(raw);

        if (
          action.type === "crash" ||
          action.type === "cashout"
        ) {
          await crash.handle(userId, action);
        } else {
          await personalGame(userId, action);
        }

        const player = await sync(userId, true);

        if (action.type === "roulette") {
          const bet = player.history.find(
            b => b.game === "ROULETTE"
          );

          if (bet) {
            socket.emit("roulette:spin", bet);
          }
        }

        return player;
      })
        .then(data => ack({ ok: true, data }))
        .catch(error => {
          ack({ ok: false, error: message(error) });
        });
    });

    socket.on("fair:verify", (id, ack) => {
      if (typeof ack !== "function") return;

      if (!allowed()) {
        ack({ ok: false, error: "Слишком много запросов" });
        return;
      }

      void getProof(userId, id)
        .then(data => ack({ ok: true, data }))
        .catch(error => {
          ack({ ok: false, error: message(error) });
        });
    });

    socket.on("chat:send", raw => {
      if (typeof raw !== "string") return;

      const text = raw.trim();

      if (
        !text ||
        text.length > 180 ||
        Date.now() - lastChat < 1000
      ) {
        return;
      }

      lastChat = Date.now();

      const item: ChatMessage = {
        id: randomUUID(),
        name: socket.data.name,
        text,
        time: Date.now()
      };

      chat.push(item);

      if (chat.length > 60) chat.shift();

      io.emit("chat:message", item);
    });
  });

  app.get("/api/health", async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`;

      res.json({
        ok: true,
        mode: "demo",
        players: io.engine.clientsCount
      });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  const handler = application.getRequestHandler();

  app.all("*", (req, res) => {
    void handler(req, res);
  });

  http.listen(port, host, () => {
    console.log(`NEON ORBIT → http://${host}:${port}`);
  });
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
```

---

# Этап 9. Агент 3 — 3D Graphics & Shader Artist

## Визуальная концепция

Цветовая палитра:

```text
Background       #070B14
Glass surface    #101827
Primary neon     #48F6BE
Plasma           #9277FF
Electric blue    #37BBFF
Explosion        #FF7946
Danger           #FF476D
Gold             #FFC76A
```

3D-сцены используют единый Canvas. При смене игры предыдущая сцена размонтируется.

---

## 9.1. Общий WebGL-контейнер

## Файл: `components/Scene.tsx`

```tsx
"use client";

import {
  Component,
  useEffect,
  useState,
  Suspense,
  type ReactNode
} from "react";

import { Canvas } from "@react-three/fiber";
import { Stars } from "@react-three/drei";

import {
  EffectComposer,
  Bloom
} from "@react-three/postprocessing";

import type {
  Game,
  CrashState,
  BetView,
  MineView
} from "@/shared/contracts";

import Rocket from "@/scenes/Rocket";
import Roulette from "@/scenes/Roulette";
import Mines from "@/scenes/Mines";
import Dice from "@/scenes/Dice";

export interface SceneProps {
  game: Game;
  crash: CrashState | null;
  latest?: BetView;
  mine: MineView | null;
  onCell: (cell: number) => void;
}

function Fallback({ mine, onCell, game, latest }: SceneProps) {
  return (
    <div className="fallback">
      <p>Режим без WebGL</p>

      {game === "MINES" ? (
        <div className="fallback-grid">
          {Array.from({ length: 25 }, (_, i) => (
            <button
              key={i}
              disabled={!mine || mine.opened.includes(i)}
              onClick={() => onCell(i)}
            >
              {mine?.opened.includes(i) ? "◆" : i + 1}
            </button>
          ))}
        </div>
      ) : (
        <strong>
          {latest?.outcome ?? "Ожидание результата"}
        </strong>
      )}
    </div>
  );
}

class Boundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed
      ? this.props.fallback
      : this.props.children;
  }
}

export default function Scene(props: SceneProps) {
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2");

      setSupported(Boolean(gl));

      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setSupported(false);
    }
  }, []);

  if (supported === null) {
    return <div className="fallback">Инициализация 3D...</div>;
  }

  if (!supported) return <Fallback {...props} />;

  return (
    <Boundary fallback={<Fallback {...props} />}>
      <Canvas
        camera={{
          position: [0, 0, 9],
          fov: 40,
          near: 0.1,
          far: 160
        }}
        dpr={[1, 1.65]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance"
        }}
      >
        <color attach="background" args={["#070b17"]} />

        <ambientLight intensity={0.7} />

        <directionalLight
          position={[4, 6, 7]}
          intensity={3}
          color="#d4e8ff"
        />

        <pointLight
          position={[-4, -2, 3]}
          intensity={35}
          color="#673cff"
        />

        <pointLight
          position={[3, 3, 4]}
          intensity={24}
          color="#28e5ff"
        />

        <Suspense fallback={null}>
          <Stars
            radius={55}
            depth={28}
            count={1800}
            factor={3}
            fade
            speed={0.3}
          />

          {props.game === "CRASH" && (
            <Rocket crash={props.crash} />
          )}

          {props.game === "ROULETTE" && (
            <Roulette bet={props.latest} />
          )}

          {props.game === "MINES" && (
            <Mines
              mine={props.mine}
              result={props.latest}
              onCell={props.onCell}
            />
          )}

          {props.game === "DICE" && (
            <Dice bet={props.latest} />
          )}

          <EffectComposer multisampling={0}>
            <Bloom
              intensity={0.85}
              luminanceThreshold={1.05}
              luminanceSmoothing={0.25}
              mipmapBlur
            />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </Boundary>
  );
}
```

---

## 9.2. Процедурная ракета

Используем:

- Корпус из цилиндров и конической геометрии.
- Металлические PBR-материалы.
- Иллюминатор с эмиссией.
- Динамический BufferGeometry для огня.
- InstancedMesh для обломков.
- Собственный GLSL-шейдер ударной волны.
- Ускоряющиеся астероиды.

## Файл: `scenes/Rocket.tsx`

```tsx
"use client";

import {
  useEffect,
  useMemo,
  useRef
} from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import type { CrashState } from "@/shared/contracts";

const COUNT = 260;

function RocketModel() {
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[0.36, 0.46, 1.65, 40]} />

        <meshStandardMaterial
          color="#d8e6f7"
          metalness={0.83}
          roughness={0.24}
        />
      </mesh>

      <mesh position={[0, 1.12, 0]}>
        <coneGeometry args={[0.365, 0.65, 40]} />

        <meshStandardMaterial
          color="#f0496a"
          metalness={0.65}
          roughness={0.22}
        />
      </mesh>

      <mesh position={[0, -0.92, 0]}>
        <cylinderGeometry args={[0.32, 0.43, 0.28, 32]} />

        <meshStandardMaterial
          color="#29364a"
          metalness={0.9}
          roughness={0.28}
        />
      </mesh>

      <mesh position={[0, 0.25, 0.39]}>
        <torusGeometry args={[0.18, 0.045, 12, 32]} />

        <meshStandardMaterial
          color="#5e7994"
          metalness={0.95}
          roughness={0.18}
        />
      </mesh>

      <mesh position={[0, 0.25, 0.41]}>
        <sphereGeometry args={[0.16, 32, 16]} />

        <meshStandardMaterial
          color="#139cff"
          emissive="#18baff"
          emissiveIntensity={1.6}
          metalness={0.3}
          roughness={0.1}
        />
      </mesh>

      {[-1, 1].map(side => (
        <mesh
          key={side}
          position={[side * 0.44, -0.62, 0]}
          rotation={[0, 0, side * 0.47]}
        >
          <boxGeometry args={[0.16, 0.72, 0.18]} />

          <meshStandardMaterial
            color="#f04468"
            metalness={0.65}
            roughness={0.23}
          />
        </mesh>
      ))}

      {[-0.7, 0.72].map(y => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry
            args={[
              y > 0 ? 0.375 : 0.455,
              y > 0 ? 0.375 : 0.455,
              0.07,
              40
            ]}
          />

          <meshStandardMaterial
            color="#364963"
            metalness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

function Exhaust({ power }: { power: number }) {
  const ref = useRef<THREE.Points>(null!);

  const positions = useMemo(
    () => new Float32Array(COUNT * 3),
    []
  );

  const particles = useMemo(
    () => Array.from({ length: COUNT }, () => ({
      phase: Math.random(),
      speed: 0.7 + Math.random(),
      angle: Math.random() * Math.PI * 2,
      radius: Math.random() * 0.22
    })),
    []
  );

  const orange = useMemo(
    () => new THREE.Color("#ff6d27"),
    []
  );

  const blue = useMemo(
    () => new THREE.Color("#19cfff"),
    []
  );

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;

    for (let i = 0; i < COUNT; i++) {
      const p = particles[i];
      const age = (p.phase + time * p.speed * 1.8) % 1;
      const radius = p.radius * (1 - age * 0.65);

      positions[i * 3] = Math.cos(p.angle) * radius;
      positions[i * 3 + 1] = -1.04 - age * (0.6 + power);
      positions[i * 3 + 2] = Math.sin(p.angle) * radius;
    }

    ref.current.geometry.attributes.position.needsUpdate = true;

    const material = ref.current.material as THREE.PointsMaterial;

    material.color
      .copy(orange)
      .lerp(blue, Math.min(1, power / 2.5))
      .multiplyScalar(2.5);
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>

      <pointsMaterial
        size={0.085}
        transparent
        opacity={0.8}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

function Explosion() {
  const group = useRef<THREE.Group>(null!);
  const pieces = useRef<THREE.InstancedMesh>(null!);
  const flash = useRef<THREE.PointLight>(null!);
  const wave = useRef<THREE.Mesh>(null!);

  const age = useRef(0);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const velocities = useMemo(
    () => Array.from({ length: 100 }, () => {
      const v = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      );

      return v.normalize().multiplyScalar(2 + Math.random() * 7);
    }),
    []
  );

  const uniforms = useMemo(
    () => ({ uAge: { value: 0 } }),
    []
  );

  useFrame((_, delta) => {
    age.current += delta;

    const t = age.current;
    const distance = (1 - Math.exp(-2.2 * t)) / 2.2;

    group.current.visible = t < 2.8;
    flash.current.intensity = 220 * Math.exp(-6 * t);

    wave.current.scale.setScalar(0.2 + t * 5);
    uniforms.uAge.value = t;

    velocities.forEach((v, i) => {
      dummy.position.copy(v).multiplyScalar(distance);

      dummy.position.y -= 0.6 * t * t;

      dummy.rotation.set(
        v.x * t,
        v.y * t,
        v.z * t
      );

      dummy.scale.setScalar(
        Math.max(0, 1 - t / 2.7)
      );

      dummy.updateMatrix();

      pieces.current.setMatrixAt(i, dummy.matrix);
    });

    pieces.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={group}>
      <pointLight
        ref={flash}
        color="#ffb05f"
        distance={15}
      />

      <instancedMesh
        ref={pieces}
        args={[undefined, undefined, 100]}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[0.075, 0]} />

        <meshStandardMaterial
          color="#ff8540"
          emissive="#ff4e0e"
          emissiveIntensity={2}
          metalness={0.6}
        />
      </instancedMesh>

      <mesh ref={wave}>
        <planeGeometry args={[2, 2]} />

        <shaderMaterial
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={`
            varying vec2 vUv;

            void main() {
              vUv = uv;

              gl_Position =
                projectionMatrix *
                modelViewMatrix *
                vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            varying vec2 vUv;
            uniform float uAge;

            void main() {
              float d = length(vUv - vec2(0.5));

              float ring =
                1.0 - smoothstep(
                  0.0,
                  0.037,
                  abs(d - 0.42)
                );

              float opacity =
                ring * max(0.0, 1.0 - uAge);

              gl_FragColor = vec4(
                2.8,
                0.75,
                0.18,
                opacity
              );
            }
          `}
        />
      </mesh>
    </group>
  );
}

function Asteroids({ power }: { power: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const rocks = useMemo(
    () => Array.from({ length: 44 }, () => ({
      x: (Math.random() - 0.5) * 22,
      y: (Math.random() - 0.5) * 15,
      z: -2 - Math.random() * 13,
      size: 0.04 + Math.random() * 0.19,
      speed: 0.5 + Math.random() * 1.5
    })),
    []
  );

  useFrame(({ clock }, delta) => {
    rocks.forEach((rock, index) => {
      rock.y -= delta * rock.speed * (0.35 + power * 2);

      if (rock.y < -8) rock.y = 8;

      dummy.position.set(rock.x, rock.y, rock.z);

      dummy.rotation.set(
        clock.elapsedTime * rock.speed,
        index,
        clock.elapsedTime * 0.3
      );

      dummy.scale.setScalar(rock.size);
      dummy.updateMatrix();

      ref.current.setMatrixAt(index, dummy.matrix);
    });

    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, 44]}
      frustumCulled={false}
    >
      <dodecahedronGeometry args={[1, 0]} />

      <meshStandardMaterial
        color="#64738e"
        roughness={0.95}
        metalness={0.18}
      />
    </instancedMesh>
  );
}

export default function Rocket({
  crash
}: {
  crash: CrashState | null;
}) {
  const rocket = useRef<THREE.Group>(null!);

  const flying = crash?.phase === "FLYING";
  const boom = crash?.phase === "CRASHED";

  const power = flying
    ? Math.min(
        3,
        Math.log((crash?.multiplier ?? 100) / 100 + 1)
      )
    : 0.12;

  const cameraRef = useRef<THREE.Camera | null>(null);

  useEffect(() => {
    return () => {
      cameraRef.current?.position.set(0, 0, 9);
    };
  }, []);

  useFrame(({ clock, camera }) => {
    cameraRef.current = camera;

    const t = clock.elapsedTime;

    const shake = flying
      ? Math.max(0, power - 1.2) * 0.035
      : 0;

    camera.position.x = (Math.random() - 0.5) * shake;
    camera.position.y = (Math.random() - 0.5) * shake;

    if (rocket.current) {
      rocket.current.position.y =
        Math.sin(t * 2) * 0.09;

      rocket.current.rotation.z =
        -0.45 + Math.sin(t * 1.8) * 0.035;

      rocket.current.rotation.y =
        Math.sin(t * 0.8) * 0.25;
    }
  });

  return (
    <>
      <Asteroids power={power} />

      <group position={[0, -0.25, 0]}>
        {boom ? (
          <Explosion key={crash?.roundId} />
        ) : (
          <group ref={rocket}>
            <RocketModel />
            <Exhaust power={power} />

            <pointLight
              position={[0, -1.25, 0]}
              intensity={3 + power * 6}
              color={power > 1.4 ? "#2ccfff" : "#ff7033"}
            />
          </group>
        )}
      </group>
    </>
  );
}
```

---

# Этап 10. Агент 3 — Европейская рулетка

Рулетка использует настоящий порядок секторов европейского колеса.

Финальный угол шарика рассчитывается из:

```text
ballAngle = wheelAngle + sectorIndex × 2π / 37 + π/2
```

Значит, визуальный результат соответствует серверному сектору, а не отдельной случайной анимации.

## Файл: `scenes/Roulette.tsx`

```tsx
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

import * as THREE from "three";

import { WHEEL, RED } from "@/shared/fair";
import type { BetView } from "@/shared/contracts";

const TAU = Math.PI * 2;
const STEP = TAU / 37;

function createWheelTexture() {
  const canvas = document.createElement("canvas");

  canvas.width = 2048;
  canvas.height = 2048;

  const ctx = canvas.getContext("2d")!;

  ctx.translate(1024, 1024);

  ctx.fillStyle = "#112d2c";
  ctx.beginPath();
  ctx.arc(0, 0, 1024, 0, TAU);
  ctx.fill();

  WHEEL.forEach((number, i) => {
    const a = -Math.PI / 2 - i * STEP;

    ctx.beginPath();

    ctx.arc(0, 0, 1010, a - STEP / 2, a + STEP / 2);
    ctx.arc(0, 0, 540, a + STEP / 2, a - STEP / 2, true);

    ctx.closePath();

    ctx.fillStyle =
      number === 0
        ? "#00a76f"
        : RED.has(number)
          ? "#c92946"
          : "#121928";

    ctx.fill();

    ctx.strokeStyle = "#d9b775";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.save();

    ctx.rotate(a + Math.PI / 2);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 58px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText(String(number), 0, -875);

    ctx.restore();
  });

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return texture;
}

interface Spin {
  start: number;
  wheelFrom: number;
  wheelTo: number;
  ballFrom: number;
  ballTo: number;
}

export default function Roulette({ bet }: { bet?: BetView }) {
  const wheel = useRef<THREE.Group>(null!);
  const ball = useRef<THREE.Mesh>(null!);

  const texture = useMemo(createWheelTexture, []);

  const camera = useThree(state => state.camera);

  const spin = useRef<Spin | null>(null);
  const currentBall = useRef(Math.PI / 2);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useEffect(() => {
    return () => {
      camera.position.set(0, 0, 9);
      camera.lookAt(0, 0, 0);
    };
  }, [camera]);

  useEffect(() => {
    if (bet?.outcome === null || bet?.outcome === undefined) {
      return;
    }

    const index = WHEEL.findIndex(n => n === bet.outcome);

    if (index < 0) return;

    const wheelFrom = wheel.current.rotation.z;
    const wheelTo = wheelFrom + TAU * 2 + 0.73;

    const target = wheelTo + Math.PI / 2 + index * STEP;

    const ballFrom = currentBall.current;

    const normalized = THREE.MathUtils.euclideanModulo(
      ballFrom - target,
      TAU
    );

    spin.current = {
      start: performance.now(),
      wheelFrom,
      wheelTo,
      ballFrom,
      ballTo: ballFrom - TAU * 5 - normalized
    };
  }, [bet?.id, bet?.outcome]);

  useFrame((_, delta) => {
    const s = spin.current;

    let radius = 1.82;
    let height = 0.23;
    let zoom = 9;

    if (s) {
      const progress = Math.min(
        1,
        (performance.now() - s.start) / 5000
      );

      const wheelEase = 1 - (1 - progress) ** 3;

      const ballEase = 1 - (1 - progress) ** 2.2;

      wheel.current.rotation.z = THREE.MathUtils.lerp(
        s.wheelFrom,
        s.wheelTo,
        wheelEase
      );

      currentBall.current = THREE.MathUtils.lerp(
        s.ballFrom,
        s.ballTo,
        ballEase
      );

      const drop = THREE.MathUtils.smoothstep(
        progress,
        0.64,
        0.96
      );

      radius = THREE.MathUtils.lerp(2.43, 1.82, drop);

      const bounce =
        Math.sin(progress * 95) *
        Math.sin(drop * Math.PI) *
        0.10;

      height = 0.23 + Math.abs(bounce);

      if (progress > 0.80) {
        zoom = 9 - drop * 1.2;
      }
    }

    ball.current.position.set(
      Math.cos(currentBall.current) * radius,
      Math.sin(currentBall.current) * radius,
      height
    );

    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      zoom,
      3.5,
      delta
    );
  });

  return (
    <group rotation={[-0.22, 0, 0]}>
      <mesh position={[0, 0, -0.18]}>
        <cylinderGeometry
          args={[2.75, 2.68, 0.3, 128]}
        />

        <meshStandardMaterial
          color="#3b2117"
          roughness={0.35}
          metalness={0.18}
        />
        {/* Ориентация основания задаётся ниже через отдельный диск */}
      </mesh>

      <mesh position={[0, 0, -0.07]}>
        <circleGeometry args={[2.76, 128]} />

        <meshStandardMaterial
          color="#391f14"
          metalness={0.25}
          roughness={0.38}
        />
      </mesh>

      <mesh>
        <torusGeometry args={[2.67, 0.16, 20, 128]} />

        <meshStandardMaterial
          color="#7c4326"
          roughness={0.38}
          metalness={0.25}
        />
      </mesh>

      {[2.56, 2.32].map(r => (
        <mesh key={r} position={[0, 0, 0.05]}>
          <torusGeometry args={[r, 0.035, 12, 128]} />

          <meshStandardMaterial
            color="#edc77c"
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
      ))}

      <group ref={wheel}>
        <mesh position={[0, 0, 0.07]}>
          <circleGeometry args={[2.3, 128]} />

          <meshStandardMaterial
            map={texture}
            roughness={0.48}
            metalness={0.08}
          />
        </mesh>

        {WHEEL.map((number, index) => {
          const angle = Math.PI / 2 + index * STEP - STEP / 2;

          return (
            <mesh
              key={number}
              position={[
                Math.cos(angle) * 1.72,
                Math.sin(angle) * 1.72,
                0.15
              ]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry args={[0.45, 0.015, 0.09]} />

              <meshStandardMaterial
                color="#e0bd79"
                metalness={0.85}
                roughness={0.22}
              />
            </mesh>
          );
        })}

        <mesh
          position={[0, 0, 0.13]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.68, 1.22, 0.3, 64]} />

          <meshStandardMaterial
            color="#713f2b"
            roughness={0.28}
            metalness={0.34}
          />
        </mesh>

        <mesh position={[0, 0, 0.43]}>
          <sphereGeometry args={[0.24, 32, 24]} />

          <meshStandardMaterial
            color="#ffd486"
            metalness={0.95}
            roughness={0.17}
          />
        </mesh>

        {[0, Math.PI / 2].map(angle => (
          <mesh
            key={angle}
            position={[0, 0, 0.45]}
            rotation={[0, 0, angle]}
          >
            <boxGeometry args={[1.3, 0.09, 0.1]} />

            <meshStandardMaterial
              color="#efca80"
              metalness={0.95}
              roughness={0.18}
            />
          </mesh>
        ))}
      </group>

      <mesh ref={ball}>
        <sphereGeometry args={[0.078, 24, 24]} />

        <meshStandardMaterial
          color="#fff7e5"
          emissive="#ffecc1"
          emissiveIntensity={0.6}
          roughness={0.15}
          metalness={0.2}
        />
      </mesh>
    </group>
  );
}
```

При переносе файла необходимо ориентировать цилиндр основания в плоскости колеса: у первого `mesh` с `position={[0, 0, -0.18]}` следует сразу использовать следующую открывающую строку вместо исходной:

```tsx
<mesh
  position={[0, 0, -0.18]}
  rotation={[Math.PI / 2, 0, 0]}
>
```

Это устраняет пересечение вертикально ориентированного цилиндра с поверхностью рулетки.

---

# Этап 11. Агент 3 — Mines и Dice

## Файл: `scenes/Mines.tsx`

```tsx
"use client";

import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import type {
  MineView,
  BetView
} from "@/shared/contracts";

function Tile({
  index,
  opened,
  enabled,
  onOpen
}: {
  index: number;
  opened: boolean;
  enabled: boolean;
  onOpen: () => void;
}) {
  const tile = useRef<THREE.Group>(null!);
  const gem = useRef<THREE.Mesh>(null!);

  const [hovered, setHovered] = useState(false);

  const x = (index % 5 - 2) * 1.02;
  const y = (2 - Math.floor(index / 5)) * 1.02;

  useFrame(({ clock }, delta) => {
    tile.current.position.z = THREE.MathUtils.damp(
      tile.current.position.z,
      hovered && enabled ? 0.18 : 0,
      12,
      delta
    );

    if (gem.current) {
      gem.current.rotation.y += delta * 1.5;

      gem.current.position.z =
        0.22 + Math.sin(clock.elapsedTime * 3 + index) * 0.05;

      const target = opened ? 1 : 0;

      const scale = THREE.MathUtils.damp(
        gem.current.scale.x,
        target,
        10,
        delta
      );

      gem.current.scale.setScalar(scale);
    }
  });

  return (
    <group
      ref={tile}
      position={[x, y, 0]}
      onPointerOver={event => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={event => {
        event.stopPropagation();

        if (enabled && !opened) {
          onOpen();
        }
      }}
    >
      <RoundedBox
        args={[0.91, 0.91, 0.2]}
        radius={0.09}
        smoothness={3}
      >
        <meshStandardMaterial
          color={
            opened
              ? "#123b39"
              : hovered && enabled
                ? "#35587d"
                : "#1b304b"
          }
          emissive={opened ? "#0e8867" : "#0b1530"}
          emissiveIntensity={opened ? 0.4 : 0.15}
          metalness={0.55}
          roughness={0.34}
        />
      </RoundedBox>

      <mesh
        ref={gem}
        scale={0}
        rotation={[0.35, 0, 0.2]}
      >
        <octahedronGeometry args={[0.32, 0]} />

        <meshStandardMaterial
          color="#66ffd2"
          emissive="#00ffa7"
          emissiveIntensity={1.25}
          metalness={0.25}
          roughness={0.14}
          flatShading
        />
      </mesh>
    </group>
  );
}

function Bomb() {
  const group = useRef<THREE.Group>(null!);
  const age = useRef(0);

  useFrame((_, delta) => {
    age.current += delta;

    group.current.scale.setScalar(
      1 + Math.sin(age.current * 8) * 0.05
    );

    group.current.rotation.y += delta;
  });

  return (
    <group ref={group} position={[0, 0, 0.7]}>
      <mesh>
        <sphereGeometry args={[0.55, 40, 32]} />

        <meshStandardMaterial
          color="#311a30"
          emissive="#ff2147"
          emissiveIntensity={0.7}
          metalness={0.83}
          roughness={0.22}
        />
      </mesh>

      <mesh position={[0, 0.57, 0]}>
        <cylinderGeometry args={[0.09, 0.14, 0.24]} />

        <meshStandardMaterial
          color="#f7b464"
          emissive="#ff5d26"
          emissiveIntensity={2}
        />
      </mesh>

      <pointLight color="#ff305b" intensity={12} />
    </group>
  );
}

export default function Mines({
  mine,
  onCell,
  result
}: {
  mine: MineView | null;
  onCell: (cell: number) => void;
  result?: BetView;
}) {
  return (
    <group rotation={[-0.19, 0, 0]}>
      {Array.from({ length: 25 }, (_, index) => (
        <Tile
          key={index}
          index={index}
          enabled={Boolean(mine)}
          opened={mine?.opened.includes(index) ?? false}
          onOpen={() => onCell(index)}
        />
      ))}

      {!mine && result?.outcome === -1 && (
        <Bomb key={result.id} />
      )}
    </group>
  );
}
```

## Файл: `scenes/Dice.tsx`

```tsx
"use client";

import { useEffect, useMemo, useRef } from "react";

import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";

import * as THREE from "three";

import type { BetView } from "@/shared/contracts";

const HALF = Math.PI / 2;

const rotations: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [HALF, 0, 0],
  3: [0, -HALF, 0],
  4: [0, HALF, 0],
  5: [-HALF, 0, 0],
  6: [Math.PI, 0, 0]
};

const faces: [number, [number, number, number]][] = [
  [1, [0, 0, 0]],
  [2, [-HALF, 0, 0]],
  [3, [0, HALF, 0]],
  [4, [0, -HALF, 0]],
  [5, [HALF, 0, 0]],
  [6, [Math.PI, 0, 0]]
];

const pips: Record<number, [number, number][]> = {
  1: [[0, 0]],

  2: [[-1, 1], [1, -1]],

  3: [[-1, 1], [0, 0], [1, -1]],

  4: [[-1, 1], [1, 1], [-1, -1], [1, -1]],

  5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],

  6: [
    [-1, 1], [1, 1],
    [-1, 0], [1, 0],
    [-1, -1], [1, -1]
  ]
};

export default function Dice({ bet }: { bet?: BetView }) {
  const dice = useRef<THREE.Group>(null!);

  const start = useRef(-10000);

  const from = useMemo(() => new THREE.Euler(), []);
  const to = useMemo(() => new THREE.Euler(), []);

  useEffect(() => {
    if (!bet?.outcome) return;

    from.copy(dice.current.rotation);

    const target = rotations[bet.outcome];

    to.set(
      target[0] + Math.PI * 6,
      target[1] + Math.PI * 8,
      target[2] + Math.PI * 4
    );

    start.current = performance.now();
  }, [bet?.id, bet?.outcome, from, to]);

  useFrame(() => {
    const t = Math.max(
      0,
      Math.min(1, (performance.now() - start.current) / 2100)
    );

    const ease = 1 - (1 - t) ** 3;

    dice.current.rotation.set(
      THREE.MathUtils.lerp(from.x, to.x, ease),
      THREE.MathUtils.lerp(from.y, to.y, ease),
      THREE.MathUtils.lerp(from.z, to.z, ease)
    );

    dice.current.position.y =
      Math.abs(Math.sin(t * Math.PI * 3)) *
      (1 - t) *
      1.4;

    dice.current.position.x =
      Math.sin(t * Math.PI * 2) * (1 - t);
  });

  return (
    <group>
      <mesh
        position={[0, -1.59, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[1.8, 2.1, 96]} />

        <meshStandardMaterial
          color="#8d71ff"
          emissive="#7951ff"
          emissiveIntensity={2}
          side={THREE.DoubleSide}
        />
      </mesh>

      <group ref={dice}>
        <RoundedBox
          args={[2.45, 2.45, 2.45]}
          radius={0.19}
          smoothness={6}
        >
          <meshStandardMaterial
            color="#d9e5ff"
            metalness={0.36}
            roughness={0.18}
          />
        </RoundedBox>

        {faces.map(([face, rotation]) => (
          <group key={face} rotation={rotation}>
            {pips[face].map(([x, y], i) => (
              <mesh
                key={i}
                position={[x * 0.63, y * 0.63, 1.228]}
              >
                <circleGeometry args={[0.155, 28]} />

                <meshStandardMaterial
                  color={face === 1 ? "#ff285e" : "#121a37"}
                  roughness={0.32}
                  metalness={0.25}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}
```

Dice использует детерминированную анимацию с затуханием, а не физический симулятор столкновений. Серверный результат определяет конечную ориентацию кубика.

---

# Этап 12. Агент 4 — Web Audio API

## Файл: `client/audio.ts`

```ts
export class SoundEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engine: AudioBufferSourceNode | null = null;
  private engineGain: GainNode | null = null;

  enabled = false;

  async enable(value: boolean) {
    this.enabled = value;

    if (!value) {
      this.stopRocket();

      if (this.master && this.context) {
        this.master.gain.setTargetAtTime(
          0,
          this.context.currentTime,
          0.025
        );
      }

      return;
    }

    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();

      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
    }

    await this.context.resume();

    this.master!.gain.setTargetAtTime(
      0.35,
      this.context.currentTime,
      0.025
    );

    this.click();
  }

  private noise(seconds: number) {
    const ctx = this.context!;

    const buffer = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * seconds),
      ctx.sampleRate
    );

    const channel = buffer.getChannelData(0);

    for (let i = 0; i < channel.length; i++) {
      channel[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();

    source.buffer = buffer;

    return source;
  }

  private tone(
    frequency: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    delay = 0
  ) {
    if (!this.enabled || !this.context || !this.master) return;

    const ctx = this.context;
    const time = ctx.currentTime + delay;

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, time);

    gain.gain.setValueAtTime(0.0001, time);

    gain.gain.exponentialRampToValueAtTime(
      volume,
      time + 0.008
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      time + duration
    );

    oscillator.connect(gain);
    gain.connect(this.master);

    oscillator.start(time);
    oscillator.stop(time + duration + 0.02);
  }

  click() {
    this.tone(940, 0.09, 0.15, "triangle");
    this.tone(1680, 0.055, 0.07);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.55, 0.13, "sine", i * 0.09);
    });
  }

  tick() {
    this.tone(1350, 0.025, 0.08, "triangle");
  }

  roulette() {
    if (!this.enabled) return;

    for (let i = 0; i < 46; i++) {
      const t = i / 46;

      this.tone(
        1100 + Math.random() * 400,
        0.045,
        0.06,
        "triangle",
        4.8 * t ** 1.65
      );
    }

    this.filteredNoise(4.8, 1100, 0.045);
  }

  private filteredNoise(
    seconds: number,
    cutoff: number,
    volume: number
  ) {
    if (!this.enabled || !this.context || !this.master) return;

    const ctx = this.context;
    const source = this.noise(seconds);

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    filter.type = "lowpass";
    filter.frequency.value = cutoff;

    gain.gain.setValueAtTime(volume, ctx.currentTime);

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      ctx.currentTime + seconds
    );

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    source.start();
    source.stop(ctx.currentTime + seconds);
  }

  explosion() {
    this.stopRocket();

    this.filteredNoise(1.7, 850, 0.8);
    this.tone(48, 1.1, 0.4, "triangle");
    this.tone(92, 0.55, 0.22);
  }

  rocket(power: number) {
    if (!this.enabled || !this.context || !this.master) return;

    const ctx = this.context;

    if (!this.engine) {
      this.engine = this.noise(2);
      this.engine.loop = true;

      const filter = ctx.createBiquadFilter();

      filter.type = "lowpass";
      filter.frequency.value = 320;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engine.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.engine.start();
    }

    this.engine.playbackRate.setTargetAtTime(
      Math.min(2.5, 0.8 + power * 0.22),
      ctx.currentTime,
      0.15
    );

    this.engineGain!.gain.setTargetAtTime(
      Math.min(0.4, 0.13 + power * 0.04),
      ctx.currentTime,
      0.1
    );
  }

  stopRocket() {
    if (!this.engine || !this.context) return;

    const ctx = this.context;

    this.engineGain?.gain.setTargetAtTime(
      0,
      ctx.currentTime,
      0.03
    );

    this.engine.stop(ctx.currentTime + 0.15);

    this.engine = null;
    this.engineGain = null;
  }
}

export const audio = new SoundEngine();
```

---

# Этап 13. Агент 4 — Клиентское состояние Zustand

## Файл: `client/store.ts`

```ts
"use client";

import { create } from "zustand";

import {
  io,
  type Socket
} from "socket.io-client";

import type {
  Action,
  Game,
  Player,
  CrashState,
  ClientEvents,
  ServerEvents,
  ChatMessage,
  LiveBet,
  FairProof
} from "@/shared/contracts";

import { audio } from "./audio";

type GameSocket = Socket<ServerEvents, ClientEvents>;

interface Store {
  socket: GameSocket | null;

  connected: boolean;
  busy: boolean;
  error: string;

  game: Game;

  player: Player | null;
  crash: CrashState | null;

  chat: ChatMessage[];
  feed: LiveBet[];

  sound: boolean;

  connect: () => () => void;
  choose: (game: Game) => void;
  toggleSound: () => Promise<void>;

  action: (action: Action) => Promise<boolean>;
  verify: (id: string) => Promise<FairProof>;

  send: (text: string) => void;
  clearError: () => void;
}

function token() {
  const key = "neon-orbit-token";

  let value = localStorage.getItem(key);

  if (!value || !/^[a-f0-9]{64}$/.test(value)) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));

    value = [...bytes]
      .map(v => v.toString(16).padStart(2, "0"))
      .join("");

    localStorage.setItem(key, value);
  }

  return value;
}

function remember(key: string, commitment: string) {
  try {
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, commitment);
    }
  } catch {
    // Без хранилища проверка возможна по скопированному хэшу.
  }
}

export const useCasino = create<Store>((set, get) => ({
  socket: null,

  connected: false,
  busy: false,
  error: "",

  game: "CRASH",

  player: null,
  crash: null,

  chat: [],
  feed: [],

  sound: false,

  connect() {
    const socket: GameSocket = io({
      auth: { token: token() },
      reconnection: true,
      reconnectionDelay: 500
    });

    set({ socket });

    socket.on("connect", () => {
      set({ connected: true, error: "" });
      socket.emit("player:sync");
    });

    socket.on("disconnect", () => {
      audio.stopRocket();

      set({
        connected: false,
        busy: false
      });
    });

    socket.on("connect_error", error => {
      set({ error: error.message });
    });

    socket.on("player:state", player => {
      const previous = get().player;
      const last = player.history[0];

      remember(
        `fair:${player.id}:${player.nonce}`,
        player.commitment
      );

      if (
        previous &&
        last &&
        previous.history[0]?.id !== last.id &&
        last.status === "WON"
      ) {
        audio.win();
      }

      set({ player });
    });

    socket.on("crash:tick", crash => {
      if (
        crash.phase === "WAITING" &&
        get().crash?.roundId !== crash.roundId
      ) {
        remember(
          `fair:crash:${crash.roundId}`,
          crash.commitment
        );
      }

      if (
        get().game === "CRASH" &&
        crash.phase === "FLYING"
      ) {
        audio.rocket(
          Math.log(crash.multiplier / 100 + 1)
        );
      } else {
        audio.stopRocket();
      }

      set({ crash });
    });

    socket.on("crash:boom", () => {
      if (get().game === "CRASH") {
        audio.explosion();
      }
    });

    socket.on("roulette:spin", () => {
      audio.roulette();
    });

    socket.on("chat:history", chat => set({ chat }));

    socket.on("chat:message", item => {
      set(state => ({
        chat: [...state.chat, item].slice(-60)
      }));
    });

    socket.on("live:bet", item => {
      set(state => ({
        feed: [item, ...state.feed].slice(0, 35)
      }));
    });

    socket.on("server:error", error => set({ error }));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      audio.stopRocket();

      set({
        socket: null,
        connected: false
      });
    };
  },

  choose(game) {
    audio.click();
    audio.stopRocket();

    set({ game, error: "" });
  },

  async toggleSound() {
    const sound = !get().sound;

    try {
      await audio.enable(sound);
      set({ sound });
    } catch {
      set({ error: "Браузер не разрешил воспроизведение" });
    }
  },

  action(action) {
    const { socket, busy, connected } = get();

    if (!socket || busy || !connected) {
      return Promise.resolve(false);
    }

    set({ busy: true, error: "" });

    audio.click();

    return new Promise(resolve => {
      let finished = false;

      const timer = window.setTimeout(() => {
        finished = true;

        set({
          busy: false,
          error: "Истекло время ожидания. Обновляем состояние."
        });

        if (socket.connected) socket.emit("player:sync");

        resolve(false);
      }, 8000);

      socket.emit("bet:place", action, reply => {
        if (finished) return;

        clearTimeout(timer);

        if (reply.ok) {
          set({
            busy: false
          });

          resolve(true);
        } else {
          set({
            busy: false,
            error: reply.error
          });

          socket.emit("player:sync");

          resolve(false);
        }
      });
    });
  },

  verify(id) {
    const socket = get().socket;

    if (!socket?.connected) {
      return Promise.reject(new Error("Нет соединения"));
    }

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error("Сервер не ответил"));
      }, 8000);

      socket.emit("fair:verify", id, reply => {
        clearTimeout(timeout);

        if (reply.ok) {
          resolve(reply.data);
        } else {
          reject(new Error(reply.error));
        }
      });
    });
  },

  send(text) {
    const socket = get().socket;

    if (socket?.connected) {
      socket.emit("chat:send", text);
    }
  },

  clearError() {
    set({ error: "" });
  }
}));
```

---

# Этап 14. Агент 4 — Интерактивный стол рулетки

## Файл: `components/RouletteTable.tsx`

```tsx
"use client";

import { useState } from "react";

import {
  RED,
  rouletteMultiplier
} from "@/shared/fair";

import type { RouletteChoice } from "@/shared/contracts";

interface Props {
  choice: RouletteChoice;
  onChange: (choice: RouletteChoice) => void;
  onChip: (amount: string) => void;
}

export default function RouletteTable({
  choice,
  onChange,
  onChip
}: Props) {
  const [hover, setHover] = useState<RouletteChoice | null>(null);

  const coverage = hover ?? choice;

  function selected(value: RouletteChoice) {
    return value.kind === choice.kind &&
      value.value === choice.value;
  }

  function zone(
    label: string,
    value: RouletteChoice,
    color = ""
  ) {
    return (
      <button
        key={`${value.kind}-${value.value ?? 0}`}
        className={`zone ${color} ${selected(value) ? "chosen" : ""}`}
        onMouseEnter={() => setHover(value)}
        onMouseLeave={() => setHover(null)}
        onClick={() => onChange(value)}
      >
        {label}
      </button>
    );
  }

  function number(value: number) {
    const covered = rouletteMultiplier(coverage, value) > 0;

    return (
      <button
        key={value}
        className={[
          "number",
          value === 0 ? "green" : RED.has(value) ? "red" : "black",
          covered ? "covered" : ""
        ].join(" ")}
        onMouseEnter={() => setHover({
          kind: "straight",
          value
        })}
        onMouseLeave={() => setHover(null)}
        onClick={() => onChange({
          kind: "straight",
          value
        })}
      >
        {value}
      </button>
    );
  }

  return (
    <div className="roulette-table">
      <div className="roulette-scroll">
        <div className="roulette-body">
          <div className="zero">{number(0)}</div>

          <div className="roulette-numbers">
            {[3, 2, 1].map(offset => (
              <div key={offset} className="roulette-row">
                {Array.from(
                  { length: 12 },
                  (_, i) => number(i * 3 + offset)
                )}

                {zone("2:1", {
                  kind: "column",
                  value: offset
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="zones">
          {[1, 2, 3].map(value => zone(
            `${(value - 1) * 12 + 1}–${value * 12}`,
            { kind: "dozen", value }
          ))}
        </div>

        <div className="zones">
          {zone("Чёт", { kind: "even" })}
          {zone("Красное", { kind: "red" }, "red")}
          {zone("Чёрное", { kind: "black" }, "black")}
          {zone("Нечёт", { kind: "odd" })}
        </div>
      </div>

      <div className="chips">
        {[1, 5, 10, 25, 100, 500].map(value => (
          <button
            className="chip"
            key={value}
            onClick={() => onChip(String(value))}
          >
            {value}
          </button>
        ))}
      </div>
    </div>
  );
}
```

Эта версия стола поддерживает выбор одной зоны на одно вращение, включая все перечисленные в техническом задании разновидности ставок. Одновременная раскладка нескольких независимых фишек по разным зонам в рамках одного вращения здесь не реализована.

---

# Этап 15. Агент 4 — Модальное окно Provably Fair

## Файл: `components/FairModal.tsx`

```tsx
"use client";

import { useState } from "react";

import {
  X,
  ShieldCheck,
  Copy
} from "lucide-react";

import { useCasino } from "@/client/store";
import { hash, verifyProof } from "@/shared/fair";

import type { FairProof } from "@/shared/contracts";

export default function FairModal({
  onClose
}: {
  onClose: () => void;
}) {
  const player = useCasino(s => s.player);
  const crash = useCasino(s => s.crash);

  const verify = useCasino(s => s.verify);
  const action = useCasino(s => s.action);

  const [seed, setSeed] = useState(
    player?.clientSeed ?? ""
  );

  const [round, setRound] = useState("");
  const [proof, setProof] = useState<FairProof | null>(null);
  const [expected, setExpected] = useState("");

  const [error, setError] = useState("");

  if (!player) return null;

  async function inspect(id: string) {
    setError("");
    setProof(null);
    setExpected("");

    try {
      const result = await verify(id);

      setProof(result);

      const key = result.game === "CRASH"
        ? `fair:crash:${result.id}`
        : `fair:${player?.id}:${result.nonce}`;

      setExpected(localStorage.getItem(key) ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка проверки");
    }
  }

  const valid = proof ? verifyProof(proof) : false;

  const committed = proof &&
    expected.length === 64 &&
    expected.toLowerCase() === proof.commitment;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <section
        className="modal glass"
        role="dialog"
        aria-modal="true"
        aria-label="Provably Fair"
        onClick={event => event.stopPropagation()}
      >
        <div className="row between">
          <h2 className="row">
            <ShieldCheck />
            Provably Fair
          </h2>

          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </div>

        <p className="muted">
          Перед ставкой сохраните хэш Server Seed.
          После завершения раунда сравните его с раскрытым секретом.
        </p>

        <label>Следующий Server Seed Hash</label>

        <div className="hash">
          {player.commitment}

          <button
            className="icon-button"
            onClick={() => {
              void navigator.clipboard.writeText(player.commitment);
            }}
          >
            <Copy size={16} />
          </button>
        </div>

        <label>Client Seed · nonce {player.nonce}</label>

        <div className="row">
          <input
            value={seed}
            maxLength={64}
            onChange={event => setSeed(event.target.value)}
          />

          <button
            className="secondary"
            onClick={() => {
              void action({ type: "seed", seed });
            }}
          >
            Сменить
          </button>
        </div>

        <label>Текущий Crash Hash</label>

        <div className="hash">
          {crash?.commitment}
        </div>

        <label>История раундов</label>

        <div className="proof-list">
          {player.history.map(bet => (
            <button
              key={bet.id}
              className="secondary"
              onClick={() => {
                setRound(bet.roundId);
                void inspect(bet.roundId);
              }}
            >
              {bet.game} · {bet.roundId.slice(-6)}
            </button>
          ))}

          {crash?.history.map(item => (
            <button
              key={item.id}
              className="secondary"
              onClick={() => {
                setRound(item.id);
                void inspect(item.id);
              }}
            >
              Crash {(item.multiplier / 100).toFixed(2)}×
            </button>
          ))}
        </div>

        <div className="row">
          <input
            placeholder="Round ID"
            value={round}
            onChange={event => setRound(event.target.value)}
          />

          <button
            className="primary"
            onClick={() => void inspect(round)}
          >
            Проверить
          </button>
        </div>

        {error && <p className="danger">{error}</p>}

        {proof && (
          <div className="proof-result">
            <label>Раскрытый Server Seed</label>
            <div className="hash">{proof.serverSeed}</div>

            <label>Вычисленный SHA-256</label>
            <div className="hash">{hash(proof.serverSeed)}</div>

            <label>Предварительно сохранённый хэш</label>

            <input
              value={expected}
              onChange={event => setExpected(event.target.value)}
              placeholder="Вставьте исходный хэш"
            />

            <p>Client Seed: {proof.clientSeed}</p>
            <p>Nonce: {proof.nonce}</p>

            <p>
              Результат:{" "}
              {proof.game === "MINES"
                ? proof.mines?.join(", ")
                : proof.game === "CRASH"
                  ? `${(proof.outcome / 100).toFixed(2)}×`
                  : proof.outcome}
            </p>

            <strong className={valid ? "positive" : "danger"}>
              {valid
                ? "Результат соответствует алгоритму"
                : "Результат не соответствует алгоритму"}
            </strong>

            <p className={committed ? "positive" : "warning"}>
              {committed
                ? "Предварительный хэш подтверждён"
                : expected
                  ? "Предварительный хэш не совпадает"
                  : "Предварительный хэш не сохранён"}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
```

---

# Этап 16. Агент 4 — Основной игровой интерфейс

## Файл: `app/layout.tsx`

```tsx
import "./globals.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "NEON ORBIT — Demo Arcade",
  description: "Процедурная 3D-аркада на виртуальные кредиты"
};

export default function Layout({
  children
}: {
  children: ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
```

## Файл: `app/page.tsx`

```tsx
import Casino from "@/client/Casino";

export default function Page() {
  return <Casino />;
}
```

## Файл: `client/Casino.tsx`

```tsx
"use client";

import {
  useEffect,
  useRef,
  useState
} from "react";

import dynamic from "next/dynamic";

import {
  Rocket,
  CircleDot,
  Gem,
  Dices,
  Orbit,
  Volume2,
  VolumeX,
  ShieldCheck,
  MessageCircle,
  Wallet,
  Send,
  X,
  Radio,
  Plus
} from "lucide-react";

import {
  credits,
  multiplier,
  MAX_BET,
  type Game,
  type RouletteChoice
} from "@/shared/contracts";

import { useCasino } from "./store";

import FairModal from "@/components/FairModal";
import RouletteTable from "@/components/RouletteTable";

const Scene = dynamic(
  () => import("@/components/Scene"),
  {
    ssr: false,
    loading: () => (
      <div className="fallback">Загрузка сцены...</div>
    )
  }
);

const navigation = [
  { id: "CRASH", name: "Crash", icon: Rocket },
  { id: "ROULETTE", name: "Roulette", icon: CircleDot },
  { id: "MINES", name: "Mines", icon: Gem },
  { id: "DICE", name: "Dice", icon: Dices }
] as const;

function Counter({ value }: { value: number }) {
  const [visible, setVisible] = useState(value);

  const current = useRef(value);

  useEffect(() => {
    const start = performance.now();
    const from = current.current;

    let frame = 0;

    function update(now: number) {
      const progress = Math.min(1, (now - start) / 420);
      const ease = 1 - (1 - progress) ** 3;

      current.current = Math.round(
        from + (value - from) * ease
      );

      setVisible(current.current);

      if (progress < 1) {
        frame = requestAnimationFrame(update);
      }
    }

    frame = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{credits(visible)}</>;
}

function Chat() {
  const chat = useCasino(s => s.chat);
  const feed = useCasino(s => s.feed);
  const send = useCasino(s => s.send);

  const [text, setText] = useState("");

  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({
      block: "nearest"
    });
  }, [chat]);

  return (
    <aside className="chat glass">
      <h3>
        <Radio size={16} />
        Live Wins
      </h3>

      <div className="live-list">
        {feed.length === 0 && (
          <p className="muted">Ожидаем первые выигрыши...</p>
        )}

        {feed.map((item, index) => (
          <div className="live-item" key={index}>
            <div>
              <strong>{item.name}</strong>
              <small>{item.game}</small>
            </div>

            <div>
              <strong className="positive">
                +{credits(item.payout)}
              </strong>

              <small>{multiplier(item.multiplier)}</small>
            </div>
          </div>
        ))}
      </div>

      <h3>
        <MessageCircle size={16} />
        Общий чат
      </h3>

      <div className="messages">
        {chat.map(item => (
          <div key={item.id} className="message">
            <strong>{item.name}</strong>
            <p>{item.text}</p>
          </div>
        ))}

        <div ref={bottom} />
      </div>

      <form
        className="row"
        onSubmit={event => {
          event.preventDefault();

          if (text.trim()) {
            send(text);
            setText("");
          }
        }}
      >
        <input
          value={text}
          maxLength={180}
          placeholder="Сообщение..."
          onChange={event => setText(event.target.value)}
        />

        <button className="icon-button" aria-label="Отправить">
          <Send size={18} />
        </button>
      </form>
    </aside>
  );
}

function Controls({
  game,
  amount,
  setAmount,
  choice,
  setChoice
}: {
  game: Game;
  amount: string;
  setAmount: (value: string) => void;
  choice: RouletteChoice;
  setChoice: (choice: RouletteChoice) => void;
}) {
  const player = useCasino(s => s.player);
  const crash = useCasino(s => s.crash);
  const action = useCasino(s => s.action);
  const busy = useCasino(s => s.busy);
  const connected = useCasino(s => s.connected);

  const [auto, setAuto] = useState("2.00");
  const [autoBet, setAutoBet] = useState(false);
  const [mineCount, setMineCount] = useState(3);
  const [face, setFace] = useState(1);
  const [animating, setAnimating] = useState(false);

  const lastAuto = useRef("");
  const timer = useRef<number | null>(null);

  const stake = Math.round(Number(amount) * 100);
  const autoValue = auto.trim()
    ? Math.round(Number(auto) * 100)
    : 0;

  useEffect(() => {
    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      !autoBet ||
      game !== "CRASH" ||
      !connected ||
      busy ||
      !player ||
      player.crashBet ||
      crash?.phase !== "WAITING" ||
      lastAuto.current === crash.roundId
    ) {
      return;
    }

    lastAuto.current = crash.roundId;

    void action({
      type: "crash",
      amount: stake,
      roundId: crash.roundId,
      autoCashout: autoValue
    }).then(ok => {
      if (!ok) setAutoBet(false);
    });
  }, [
    autoBet,
    game,
    connected,
    busy,
    player,
    crash?.phase,
    crash?.roundId,
    stake,
    autoValue,
    action
  ]);

  if (!player) return null;

  const blocked = busy || !connected || animating;

  const adjust = (factor: number) => {
    const value = Math.min(
      MAX_BET,
      player.balance,
      Math.max(10, Math.round((stake || 10) * factor))
    );

    setAmount((value / 100).toFixed(2));
  };

  async function instant() {
    if (!player) return;

    const result = game === "ROULETTE"
      ? await action({
          type: "roulette",
          amount: stake,
          nonce: player.nonce,
          choice
        })
      : await action({
          type: "dice",
          amount: stake,
          nonce: player.nonce,
          face
        });

    if (result) {
      setAnimating(true);

      timer.current = window.setTimeout(
        () => setAnimating(false),
        game === "ROULETTE" ? 5000 : 2100
      );
    }
  }

  return (
    <section className="controls glass">
      <div className="stake-box">
        <label>Размер ставки · DEMO</label>

        <div className="row">
          <input
            type="number"
            min="0.1"
            max="1000"
            step="0.1"
            value={amount}
            onChange={event => setAmount(event.target.value)}
          />

          <button
            className="secondary"
            onClick={() => adjust(0.5)}
          >
            ½
          </button>

          <button
            className="secondary"
            onClick={() => adjust(2)}
          >
            2×
          </button>

          <button
            className="secondary"
            onClick={() => {
              setAmount(
                (Math.min(player.balance, MAX_BET) / 100).toFixed(2)
              );
            }}
          >
            Max
          </button>
        </div>
      </div>

      {game === "CRASH" && (
        <>
          <div className="auto-controls">
            <div>
              <label>Авто-вывод · ×</label>

              <input
                type="number"
                min="1.01"
                step="0.01"
                placeholder="Выкл."
                value={auto}
                onChange={event => setAuto(event.target.value)}
              />
            </div>

            <label className="check-label">
              <input
                type="checkbox"
                checked={autoBet}
                onChange={event => setAutoBet(event.target.checked)}
              />

              Авто-ставка
            </label>
          </div>

          {player.crashBet ? (
            <button
              className="primary large"
              disabled={blocked || crash?.phase !== "FLYING"}
              onClick={() => {
                if (crash) {
                  void action({
                    type: "cashout",
                    roundId: crash.roundId
                  });
                }
              }}
            >
              {crash?.phase === "FLYING"
                ? `Забрать ${credits(
                    Math.floor(
                      player.crashBet.amount *
                      crash.multiplier / 100
                    )
                  )}`
                : "Ставка принята"}
            </button>
          ) : (
            <button
              className="primary large"
              disabled={blocked || crash?.phase !== "WAITING"}
              onClick={() => {
                if (crash) {
                  void action({
                    type: "crash",
                    amount: stake,
                    roundId: crash.roundId,
                    autoCashout: autoValue
                  });
                }
              }}
            >
              {crash?.phase === "WAITING"
                ? "Сделать ставку"
                : "Следующий раунд"}
            </button>
          )}
        </>
      )}

      {game === "ROULETTE" && (
        <>
          <RouletteTable
            choice={choice}
            onChange={setChoice}
            onChip={setAmount}
          />

          <button
            className="primary large"
            disabled={blocked}
            onClick={() => void instant()}
          >
            {animating ? "Колесо вращается..." : "Вращать колесо"}
          </button>
        </>
      )}

      {game === "MINES" && (
        <>
          <label>Количество мин: {mineCount}</label>

          <input
            type="range"
            min={1}
            max={24}
            value={player.mine?.mines ?? mineCount}
            disabled={Boolean(player.mine)}
            onChange={event => setMineCount(+event.target.value)}
          />

          {player.mine ? (
            <>
              <div className="row between">
                <span>
                  Открыто: {player.mine.opened.length}
                </span>

                <strong className="positive">
                  {multiplier(player.mine.multiplier)}
                </strong>
              </div>

              <button
                className="primary large"
                disabled={blocked || !player.mine.opened.length}
                onClick={() => {
                  if (player.mine) {
                    void action({
                      type: "collect",
                      roundId: player.mine.roundId
                    });
                  }
                }}
              >
                Забрать{" "}
                {credits(Math.floor(
                  player.mine.amount *
                  player.mine.multiplier / 100
                ))}
              </button>
            </>
          ) : (
            <button
              className="primary large"
              disabled={blocked}
              onClick={() => {
                void action({
                  type: "mines",
                  amount: stake,
                  nonce: player.nonce,
                  mines: mineCount
                });
              }}
            >
              Начать партию
            </button>
          )}
        </>
      )}

      {game === "DICE" && (
        <>
          <label>Выберите грань · Выплата 5.94×</label>

          <div className="dice-buttons">
            {[1, 2, 3, 4, 5, 6].map(value => (
              <button
                key={value}
                className={
                  face === value
                    ? "secondary chosen"
                    : "secondary"
                }
                onClick={() => setFace(value)}
              >
                {value}
              </button>
            ))}
          </div>

          <button
            className="primary large"
            disabled={blocked}
            onClick={() => void instant()}
          >
            {animating ? "Бросок..." : "Бросить кубик"}
          </button>
        </>
      )}
    </section>
  );
}

export default function Casino() {
  const connect = useCasino(s => s.connect);

  const connected = useCasino(s => s.connected);
  const player = useCasino(s => s.player);

  const game = useCasino(s => s.game);
  const choose = useCasino(s => s.choose);

  const crash = useCasino(s => s.crash);

  const action = useCasino(s => s.action);

  const error = useCasino(s => s.error);
  const clearError = useCasino(s => s.clearError);

  const sound = useCasino(s => s.sound);
  const toggleSound = useCasino(s => s.toggleSound);

  const [fairOpen, setFairOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);

  const [amount, setAmount] = useState("10.00");

  const [choice, setChoice] = useState<RouletteChoice>({
    kind: "red"
  });

  useEffect(() => connect(), [connect]);

  useEffect(() => {
    if (!error) return;

    const timer = setTimeout(clearError, 5500);

    return () => clearTimeout(timer);
  }, [error, clearError]);

  const latest = player?.history.find(b => b.game === game);

  const seconds = crash
    ? Math.max(0, (crash.startsAt - crash.serverTime) / 1000)
    : 0;

  return (
    <div className="app">
      <header className="header glass">
        <div className="brand">
          <Orbit size={30} />
          <span>
            NEON<span className="positive">ORBIT</span>
          </span>
        </div>

        <div className="balance">
          <Wallet size={18} />

          <strong>
            <Counter value={player?.balance ?? 0} />
          </strong>

          <small>DEMO</small>

          <button
            className="faucet"
            title="Пополнить демо-баланс на 1 000 кредитов"
            disabled={!connected}
            onClick={() => void action({ type: "faucet" })}
          >
            <Plus size={20} />
          </button>
        </div>

        <div className="row header-actions">
          <button
            className="icon-button"
            aria-label="Звук"
            onClick={() => void toggleSound()}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>

          <button
            className="icon-button"
            title="Provably Fair"
            onClick={() => setFairOpen(true)}
          >
            <ShieldCheck />
          </button>

          <button
            className="icon-button"
            title="Live-чат"
            onClick={() => setChatOpen(v => !v)}
          >
            <MessageCircle />
          </button>

          <div className="profile">
            {player?.name ?? "Подключение"}
          </div>
        </div>
      </header>

      <div className={`workspace ${chatOpen ? "" : "no-chat"}`}>
        <nav className="sidebar glass">
          <small className="muted nav-caption">ORIGINALS</small>

          {navigation.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-button ${game === item.id ? "active" : ""}`}
                onClick={() => choose(item.id)}
              >
                <Icon size={20} />
                {item.name}
              </button>
            );
          })}

          <div className="sidebar-footer">
            <div className="connection">
              <span className={connected ? "dot online" : "dot"} />
              {connected ? "Подключено" : "Переподключение"}
            </div>

            <p className="muted">
              Только виртуальные кредиты.
              Без денежных операций.
            </p>
          </div>
        </nav>

        <main className="main">
          <div className="game-heading">
            <div>
              <small>NEON ORBIT ORIGINALS</small>

              <h1>
                {navigation.find(item => item.id === game)?.name}
              </h1>
            </div>

            <span className="demo-badge">DEMO MODE</span>
          </div>

          {game === "CRASH" && (
            <div className="history-strip">
              {crash?.history.map(item => (
                <button
                  key={item.id}
                  className={
                    item.multiplier >= 1000
                      ? "badge epic"
                      : item.multiplier >= 200
                        ? "badge good"
                        : "badge"
                  }
                  onClick={() => setFairOpen(true)}
                >
                  {multiplier(item.multiplier)}
                </button>
              ))}
            </div>
          )}

          <div className="stage glass">
            <Scene
              key={game}
              game={game}
              crash={crash}
              latest={latest}
              mine={player?.mine ?? null}
              onCell={cell => {
                if (!player?.mine) return;

                void action({
                  type: "reveal",
                  roundId: player.mine.roundId,
                  revision: player.mine.opened.length,
                  cell
                });
              }}
            />

            {game === "CRASH" && (
              <div className="crash-overlay">
                {crash?.phase === "WAITING" ? (
                  <>
                    <span>СТАРТ ЧЕРЕЗ</span>
                    <strong>{seconds.toFixed(1)} с</strong>
                  </>
                ) : (
                  <>
                    <span>
                      {crash?.phase === "CRASHED"
                        ? "CRASHED"
                        : "В ПОЛЁТЕ"}
                    </span>

                    <strong
                      className={
                        crash?.phase === "CRASHED"
                          ? "danger"
                          : "positive"
                      }
                    >
                      {multiplier(crash?.multiplier ?? 100)}
                    </strong>
                  </>
                )}
              </div>
            )}

            {game !== "CRASH" && latest && !(
              game === "MINES" && player?.mine
            ) && (
              <div className="result-pill">
                {game !== "MINES" && (
                  <span>Выпало: {latest.outcome}</span>
                )}

                <strong
                  className={latest.payout ? "positive" : "danger"}
                >
                  {latest.payout
                    ? `+${credits(latest.payout)}`
                    : "Нет выигрыша"}
                </strong>
              </div>
            )}

            {!connected && (
              <div className="offline">
                Восстановление соединения...
              </div>
            )}
          </div>

          <Controls
            key={game}
            game={game}
            amount={amount}
            setAmount={setAmount}
            choice={choice}
            setChoice={setChoice}
          />

          <section className="history glass">
            <h3>Мои последние ставки</h3>

            <div className="history-table">
              <div className="history-row history-head">
                <span>Игра</span>
                <span>Ставка</span>
                <span>Коэф.</span>
                <span>Выплата</span>
              </div>

              {player?.history.slice(0, 10).map(bet => (
                <button
                  key={bet.id}
                  className="history-row"
                  onClick={() => setFairOpen(true)}
                >
                  <span>{bet.game}</span>
                  <span>{credits(bet.amount)}</span>
                  <span>{multiplier(bet.multiplier)}</span>

                  <span
                    className={bet.payout ? "positive" : "muted"}
                  >
                    {credits(bet.payout)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </main>

        {chatOpen && <Chat />}
      </div>

      {fairOpen && (
        <FairModal onClose={() => setFairOpen(false)} />
      )}

      {error && (
        <div role="alert" className="toast">
          {error}

          <button onClick={clearError}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
```

---

# Этап 17. Агент 4 — Дизайн-система и адаптивность

## Файл: `app/globals.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  color-scheme: dark;

  --bg: #070b14;
  --panel: #101827;
  --panel-2: #162237;

  --text: #e9f0fc;
  --muted: #8796ae;

  --border: rgba(153, 183, 231, 0.11);

  --green: #48f6be;
  --purple: #9277ff;
  --danger: #ff5378;

  --radius: 18px;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background:
    radial-gradient(
      ellipse at 45% -10%,
      #19234a 0,
      transparent 46%
    ),
    var(--bg);

  color: var(--text);

  font-family:
    Inter,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Arial,
    sans-serif;

  font-size: 14px;

  min-height: 100vh;

  font-variant-numeric: tabular-nums;
}

button,
input {
  font: inherit;
}

button {
  color: inherit;
  cursor: pointer;
  border: 0;
  transition:
    background 160ms,
    transform 160ms,
    color 160ms,
    box-shadow 160ms,
    opacity 160ms;
}

button:active:not(:disabled) {
  transform: scale(0.97);
}

button:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

button:focus-visible,
input:focus-visible {
  outline: 2px solid var(--green);
  outline-offset: 3px;
}

input {
  width: 100%;
  min-width: 0;

  background: #0a1322;
  color: var(--text);

  border: 1px solid var(--border);
  border-radius: 11px;

  padding: 13px 15px;
}

input:focus {
  border-color: #48f6be88;
}

input[type="range"] {
  padding: 0;
  accent-color: var(--green);
}

input[type="checkbox"] {
  width: 17px;
  height: 17px;

  accent-color: var(--green);
}

label {
  display: block;

  color: #a5b4cc;
  font-size: 13px;
  font-weight: 600;

  margin-bottom: 7px;
}

h1,
h2,
h3,
p {
  margin: 0;
}

h1 {
  font-size: 29px;
  letter-spacing: -1px;
  font-weight: 800;
}

h2 {
  font-size: 22px;
  font-weight: 750;
}

h3 {
  font-size: 15px;
  font-weight: 700;

  display: flex;
  align-items: center;
  gap: 9px;
}

small {
  font-size: 11px;
  color: var(--muted);
}

::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}

::-webkit-scrollbar-thumb {
  background: #32425c;
  border-radius: 10px;
}

.glass {
  background: linear-gradient(
    145deg,
    rgba(20, 31, 50, 0.93),
    rgba(13, 21, 35, 0.93)
  );

  border: 1px solid var(--border);

  border-radius: var(--radius);

  box-shadow:
    0 20px 50px #00000016,
    inset 0 1px 0 #ffffff03;

  backdrop-filter: blur(18px);
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.between {
  justify-content: space-between;
}

.positive {
  color: var(--green);
}

.danger {
  color: var(--danger);
}

.warning {
  color: #ffc76a;
}

.muted {
  color: var(--muted);
}

.app {
  max-width: 1900px;
  margin: auto;
  padding: 16px;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;

  min-height: 76px;
  padding: 13px 21px;

  gap: 15px;

  position: sticky;
  top: 10px;

  z-index: 30;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;

  font-size: 21px;
  font-weight: 900;
  letter-spacing: -0.6px;
}

.brand > svg {
  color: var(--green);
  filter: drop-shadow(0 0 12px #48f6be65);
}

.balance {
  display: flex;
  align-items: center;
  gap: 12px;

  background: #080f1e;
  border: 1px solid var(--border);
  border-radius: 14px;

  padding: 5px 5px 5px 15px;
}

.balance > svg {
  color: var(--green);
}

.balance strong {
  font-size: 17px;
}

.faucet,
.icon-button {
  display: grid;
  place-items: center;

  flex-shrink: 0;

  width: 39px;
  height: 39px;

  border-radius: 11px;
}

.faucet {
  color: #06271c;
  background: var(--green);
}

.faucet:hover {
  box-shadow: 0 0 20px #48f6be5c;
}

.icon-button {
  color: #a8b6cf;
  background: #ffffff05;
}

.icon-button:hover {
  background: #ffffff10;
  color: #fff;
}

.icon-button svg {
  width: 20px;
  height: 20px;
}

.profile {
  padding: 12px;
  border-left: 1px solid var(--border);

  color: #b7c6dd;
  font-weight: 650;
}

.workspace {
  display: grid;

  grid-template-columns:
    190px
    minmax(0, 1fr)
    280px;

  gap: 16px;
  align-items: start;

  margin-top: 16px;
}

.workspace.no-chat {
  grid-template-columns:
    190px
    minmax(0, 1fr);
}

.sidebar {
  padding: 14px;

  display: flex;
  flex-direction: column;
  gap: 7px;

  min-height: 480px;

  position: sticky;
  top: 104px;
}

.nav-caption {
  padding: 12px 14px;
  letter-spacing: 1.8px;
  font-weight: 800;
}

.nav-button {
  display: flex;
  align-items: center;
  gap: 12px;

  padding: 15px;

  border-radius: 12px;

  color: #9caecb;
  font-weight: 650;
}

.nav-button:hover {
  color: white;
  background: #ffffff08;
}

.nav-button.active {
  color: var(--green);

  background: linear-gradient(
    90deg,
    #48f6be1b,
    #48f6be05
  );

  box-shadow: inset 3px 0 0 var(--green);
}

.sidebar-footer {
  margin-top: auto;
  padding: 12px;

  display: grid;
  gap: 14px;

  font-size: 12px;
  line-height: 1.6;
}

.connection {
  display: flex;
  align-items: center;
  gap: 7px;
}

.dot {
  width: 7px;
  height: 7px;

  background: var(--danger);
  border-radius: 50%;
}

.dot.online {
  background: var(--green);
  box-shadow: 0 0 9px var(--green);
}

.main {
  display: flex;
  flex-direction: column;

  min-width: 0;
  gap: 14px;
}

.game-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;

  padding: 8px 6px;
}

.game-heading small {
  letter-spacing: 1.8px;
  font-weight: 700;
}

.demo-badge {
  color: #baa9ff;
  background: #9277ff13;

  border: 1px solid #9277ff30;
  border-radius: 9px;

  padding: 8px 12px;

  font-size: 11px;
  font-weight: 750;
  letter-spacing: 1px;
}

.history-strip {
  display: flex;
  gap: 7px;

  overflow-x: auto;
  min-height: 33px;
}

.badge {
  flex-shrink: 0;

  padding: 7px 13px;

  color: #91a5c3;
  background: #152138;

  border-radius: 9px;

  font-size: 12px;
  font-weight: 750;
}

.badge.good {
  background: #13382f;
  color: var(--green);
}

.badge.epic {
  background: #33245a;
  color: #c4a1ff;
}

.stage {
  height: clamp(370px, 48vh, 640px);

  overflow: hidden;

  position: relative;
  isolation: isolate;

  background: #070b17;
}

.stage > div:first-child {
  width: 100%;
  height: 100%;
}

.stage canvas {
  display: block;
  touch-action: manipulation;
}

.crash-overlay {
  position: absolute;
  top: 25px;
  left: 26px;

  display: flex;
  flex-direction: column;

  pointer-events: none;
  text-shadow: 0 0 20px #070b17;
}

.crash-overlay span {
  color: #a7b8d6;
  font-size: 12px;
  font-weight: 700;

  letter-spacing: 2px;
}

.crash-overlay strong {
  font-size: clamp(35px, 5vw, 70px);
  letter-spacing: -2px;

  font-weight: 850;
  line-height: 1.15;
}

.result-pill {
  position: absolute;
  left: 50%;
  bottom: 18px;

  transform: translateX(-50%);

  display: flex;
  gap: 16px;

  white-space: nowrap;

  background: #0c1526d9;
  backdrop-filter: blur(12px);

  border: 1px solid var(--border);
  border-radius: 12px;

  padding: 12px 19px;

  pointer-events: none;
}

.offline,
.fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  gap: 15px;

  color: #a8b9d4;
}

.offline {
  position: absolute;
  inset: 0;

  background: #070b14aa;
}

.fallback-grid {
  display: grid;
  grid-template-columns: repeat(5, 42px);
  gap: 6px;
}

.fallback-grid button {
  height: 42px;
  background: #213451;
  border-radius: 7px;
}

.controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 17px;

  padding: 20px;
}

.secondary {
  background: #21314a;
  color: #d8e4f6;

  padding: 12px 16px;
  border-radius: 11px;

  font-weight: 650;

  white-space: nowrap;
}

.secondary:hover {
  background: #2b4061;
}

.primary {
  background: linear-gradient(
    110deg,
    #48f6be,
    #31dba9
  );

  color: #052c20;

  font-weight: 800;

  border-radius: 12px;

  padding: 13px 20px;

  white-space: nowrap;
}

.primary:hover:not(:disabled) {
  box-shadow: 0 0 30px #48f6be36;
  transform: translateY(-1px);
}

.primary.large {
  width: 100%;
  min-height: 55px;

  font-size: 16px;
}

.auto-controls {
  display: grid;
  grid-template-columns: 1fr 1fr;

  align-items: end;
  gap: 16px;
}

.check-label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;

  min-height: 47px;
  margin: 0;

  color: #bacee7;
}

.dice-buttons {
  display: grid;
  grid-template-columns: repeat(6, 1fr);

  gap: 8px;
}

.chosen {
  box-shadow:
    inset 0 0 0 2px var(--green),
    0 0 16px #48f6be1c;

  color: var(--green) !important;
}

.roulette-table {
  min-width: 0;

  display: grid;
  gap: 14px;
}

.roulette-scroll {
  overflow-x: auto;
  padding-bottom: 5px;
}

.roulette-body {
  display: flex;
  gap: 3px;

  min-width: 480px;
}

.roulette-numbers {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.roulette-row {
  display: grid;
  grid-template-columns: repeat(13, minmax(0, 1fr));

  gap: 3px;
}

.number,
.zone {
  background: #21314a;

  color: #fff;

  min-height: 37px;

  font-size: 12px;
  font-weight: 750;

  border-radius: 6px;
}

.red {
  background: #ac2947;
}

.black {
  background: #1b2232;
}

.green {
  background: #087855;
}

.zero button {
  height: 100%;
  min-width: 34px;
}

.covered {
  box-shadow: inset 0 0 0 2px #62ffcc;
  filter: brightness(1.2);
}

.zones {
  display: flex;
  gap: 4px;

  margin-top: 5px;
  min-width: 480px;
}

.zones button {
  flex: 1;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 13px;
}

.chip {
  width: 46px;
  height: 46px;

  background: radial-gradient(
    circle,
    #344866 50%,
    #1c2a41 55%
  );

  border: 4px dashed #96bde7;
  border-radius: 50%;

  font-size: 12px;
  font-weight: 750;
}

.chip:nth-child(2n) {
  border-color: #c79aff;
}

.chip:nth-child(3n) {
  border-color: #48f6be;
}

.chip:hover {
  transform: translateY(-4px);
}

.chat {
  position: sticky;
  top: 104px;

  height: calc(100vh - 122px);

  display: flex;
  flex-direction: column;
  gap: 16px;

  padding: 18px;
}

.live-list {
  min-height: 130px;
  max-height: 30%;

  overflow-y: auto;
}

.live-item {
  display: flex;
  justify-content: space-between;

  padding: 12px 0;

  border-bottom: 1px solid var(--border);

  font-size: 12px;
}

.live-item div {
  display: grid;
  gap: 5px;
}

.live-item div:last-child {
  text-align: right;
}

.messages {
  flex: 1;

  overflow-y: auto;

  display: flex;
  flex-direction: column;
  gap: 12px;

  min-height: 60px;

  padding-right: 6px;
}

.message {
  overflow-wrap: anywhere;
}

.message strong {
  color: #a994ff;
  font-size: 12px;
}

.message p {
  color: #c3d1e6;

  margin-top: 5px;

  line-height: 1.5;
}

.history {
  padding: 20px;
}

.history-table {
  margin-top: 15px;
}

.history-row {
  width: 100%;

  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr 1fr;
  gap: 10px;

  padding: 13px 8px;

  text-align: left;

  border-bottom: 1px solid var(--border);

  font-size: 13px;
}

.history-row span:last-child {
  text-align: right;
}

.history-row:hover {
  background: #ffffff04;
}

.history-head {
  color: var(--muted);
  font-size: 12px;
}

.modal-overlay {
  position: fixed;
  inset: 0;

  z-index: 100;

  display: grid;
  place-items: center;

  padding: 20px;

  background: #02050bd6;
  backdrop-filter: blur(10px);
}

.modal {
  width: min(600px, 100%);
  max-height: 90vh;

  overflow-y: auto;

  padding: 25px;

  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal label {
  margin: 0;
}

.hash {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  background: #09111e;

  border: 1px solid var(--border);
  border-radius: 10px;

  padding: 13px;

  color: #8de4d1;

  font-family: monospace;
  font-size: 12px;

  overflow-wrap: anywhere;
  word-break: break-all;
}

.proof-list {
  display: flex;
  gap: 7px;

  overflow-x: auto;

  padding-bottom: 7px;
}

.proof-list button {
  font-size: 12px;
}

.proof-result {
  display: grid;
  gap: 12px;

  overflow-wrap: anywhere;
}

.toast {
  position: fixed;

  z-index: 120;

  bottom: 25px;
  left: 50%;

  display: flex;
  align-items: center;
  gap: 20px;

  width: max-content;
  max-width: calc(100% - 30px);

  transform: translateX(-50%);

  padding: 16px 22px;

  color: #ffc1cc;
  background: #381928;

  border: 1px solid #ff53784a;
  border-radius: 13px;

  box-shadow: 0 8px 50px #0005;
}

@media (max-width: 1200px) {
  .workspace {
    grid-template-columns:
      160px
      minmax(0, 1fr)
      245px;
  }

  .workspace.no-chat {
    grid-template-columns:
      160px
      minmax(0, 1fr);
  }

  .profile {
    display: none;
  }

  .sidebar {
    padding: 10px;
  }
}

@media (max-width: 1000px) {
  .workspace,
  .workspace.no-chat {
    grid-template-columns: minmax(0, 1fr);
  }

  .sidebar {
    min-height: auto;

    position: static;

    flex-direction: row;

    padding: 8px;

    overflow-x: auto;
  }

  .sidebar-footer,
  .nav-caption {
    display: none;
  }

  .nav-button {
    flex: 1;
    justify-content: center;

    white-space: nowrap;
  }

  .nav-button.active {
    box-shadow: inset 0 -3px 0 var(--green);
  }

  .chat {
    height: 500px;
    position: static;
  }
}

@media (max-width: 650px) {
  .app {
    padding: 8px;
  }

  .header {
    top: 5px;

    flex-wrap: wrap;

    gap: 9px;

    padding: 12px;
  }

  .brand {
    font-size: 17px;
  }

  .brand svg {
    width: 24px;
  }

  .balance {
    order: 3;

    width: 100%;
    justify-content: center;
  }

  .header-actions {
    gap: 3px;
  }

  .icon-button {
    width: 33px;
    height: 33px;
  }

  .workspace {
    margin-top: 10px;
    gap: 10px;
  }

  .sidebar {
    gap: 4px;
  }

  .nav-button {
    padding: 12px 10px;
    gap: 6px;

    font-size: 12px;
  }

  .nav-button svg {
    width: 16px;
  }

  .stage {
    height: min(95vw, 430px);
  }

  .crash-overlay {
    left: 16px;
    top: 16px;
  }

  .controls,
  .history {
    padding: 14px;
  }

  .secondary {
    padding: 12px;
  }

  .history-row {
    font-size: 11px;
    gap: 4px;
  }

  .modal {
    padding: 17px;
  }

  .modal-overlay {
    padding: 10px;
  }

  .dice-buttons {
    gap: 5px;
  }

  .result-pill {
    font-size: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

# Этап 18. Агент 5 — QA, Security & DevOps

## 18.1. Unit-тесты

Проверяем:

- Детерминированность SHA-256.
- Корректность предварительного хэша.
- Проверку изменённого результата.
- Все сектора рулетки.
- Выплаты на красное и чёрное.
- Дюжины и колонки.
- Граничные значения Mines.
- Уникальность мин.
- Соответствие коэффициентов.
- Валидацию отрицательных ставок.

## Файл: `tests/fair.test.ts`

```ts
import {
  describe,
  it,
  expect
} from "vitest";

import {
  hash,
  digest,
  rouletteNumber,
  rouletteMultiplier,
  diceNumber,
  crashPoint,
  mineMultiplier,
  minePositions,
  payout,
  verifyProof,
  WHEEL,
  RED,
  type Seed
} from "../shared/fair";

import { actionSchema } from "../server/games";

const seed: Seed = {
  serverSeed: "0123456789abcdef".repeat(4),
  clientSeed: "neon-orbit-test",
  nonce: 42
};

describe("SHA-256", () => {
  it("проходит стандартный тестовый вектор", () => {
    expect(hash("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223" +
      "b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("детерминирован", () => {
    expect(digest(seed, "CRASH")).toBe(
      digest(seed, "CRASH")
    );
  });

  it("изменяется при смене nonce", () => {
    expect(digest(seed, "DICE")).not.toBe(
      digest({ ...seed, nonce: 43 }, "DICE")
    );
  });

  it("разделяет домены игр", () => {
    expect(digest(seed, "CRASH")).not.toBe(
      digest(seed, "ROULETTE")
    );
  });
});

describe("Provably Fair", () => {
  it("подтверждает корректную рулетку", () => {
    expect(verifyProof({
      ...seed,
      id: "round-1",
      game: "ROULETTE",
      commitment: hash(seed.serverSeed),
      outcome: rouletteNumber(seed)
    })).toBe(true);
  });

  it("обнаруживает подмену результата", () => {
    expect(verifyProof({
      ...seed,
      id: "round-2",
      game: "ROULETTE",
      commitment: hash(seed.serverSeed),
      outcome: (rouletteNumber(seed) + 1) % 37
    })).toBe(false);
  });

  it("обнаруживает подмену Server Seed", () => {
    expect(verifyProof({
      ...seed,
      serverSeed: "modified",
      id: "round-3",
      game: "DICE",
      commitment: hash(seed.serverSeed),
      outcome: diceNumber(seed)
    })).toBe(false);
  });
});

describe("European roulette", () => {
  it("содержит ровно 37 уникальных секторов", () => {
    expect(WHEEL).toHaveLength(37);

    expect(new Set(WHEEL).size).toBe(37);

    expect([...WHEEL].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 37 }, (_, index) => index)
    );
  });

  it("содержит 18 красных чисел", () => {
    expect(RED.size).toBe(18);
  });

  it("прямая ставка платит 36×", () => {
    expect(rouletteMultiplier(
      { kind: "straight", value: 17 },
      17
    )).toBe(3600);
  });

  it("нулевой сектор выигрывает прямую ставку", () => {
    expect(rouletteMultiplier(
      { kind: "straight", value: 0 },
      0
    )).toBe(3600);
  });

  it("ноль не считается красным или чёрным", () => {
    expect(rouletteMultiplier({ kind: "red" }, 0)).toBe(0);
    expect(rouletteMultiplier({ kind: "black" }, 0)).toBe(0);
  });

  it("ноль не выигрывает чётность", () => {
    expect(rouletteMultiplier({ kind: "even" }, 0)).toBe(0);
    expect(rouletteMultiplier({ kind: "odd" }, 0)).toBe(0);
  });

  it("дюжины покрывают по 12 секторов", () => {
    for (let value = 1; value <= 3; value++) {
      const covered = WHEEL.filter(number =>
        rouletteMultiplier(
          { kind: "dozen", value },
          number
        ) === 300
      );

      expect(covered).toHaveLength(12);
    }
  });

  it("колонки покрывают по 12 секторов", () => {
    for (let value = 1; value <= 3; value++) {
      const covered = WHEEL.filter(number =>
        rouletteMultiplier(
          { kind: "column", value },
          number
        ) === 300
      );

      expect(covered).toHaveLength(12);
    }
  });

  it("возврат прямой ставки равен 36/37", () => {
    const average = WHEEL.reduce(
      (sum, number) => sum + rouletteMultiplier(
        { kind: "straight", value: 17 },
        number
      ),
      0
    ) / 3700;

    expect(average).toBeCloseTo(36 / 37, 10);
  });

  it("возврат красного равен 36/37", () => {
    const average = WHEEL.reduce(
      (sum, number) =>
        sum + rouletteMultiplier({ kind: "red" }, number),
      0
    ) / 3700;

    expect(average).toBeCloseTo(36 / 37, 10);
  });
});

describe("Mines", () => {
  it("генерирует уникальные позиции", () => {
    for (let count = 1; count <= 24; count++) {
      const positions = minePositions(seed, count);

      expect(positions).toHaveLength(count);
      expect(new Set(positions).size).toBe(count);

      for (const index of positions) {
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(25);
      }
    }
  });

  it("детерминированно восстанавливает поле", () => {
    expect(minePositions(seed, 7)).toEqual(
      minePositions(seed, 7)
    );
  });

  it("начальный множитель равен 1×", () => {
    expect(mineMultiplier(3, 0)).toBe(100);
  });

  it("корректно платит при 24 минах", () => {
    expect(mineMultiplier(24, 1)).toBe(2475);
  });

  it("множитель возрастает после успешного открытия", () => {
    for (let mines = 1; mines <= 24; mines++) {
      let previous = 100;

      for (let opened = 1; opened <= 25 - mines; opened++) {
        const current = mineMultiplier(mines, opened);

        expect(current).toBeGreaterThanOrEqual(previous);

        previous = current;
      }
    }
  });

  it("полное раскрытие с одной миной платит 24.75×", () => {
    expect(mineMultiplier(1, 24)).toBe(2475);
  });

  it("отклоняет невозможное поле", () => {
    expect(() => minePositions(seed, 25)).toThrow();
    expect(() => mineMultiplier(24, 2)).toThrow();
  });
});

describe("Crash", () => {
  it("точка взрыва детерминирована", () => {
    expect(crashPoint(seed)).toBe(crashPoint(seed));
  });

  it("точка взрыва находится в установленном диапазоне", () => {
    for (let nonce = 0; nonce < 2000; nonce++) {
      const point = crashPoint({ ...seed, nonce });

      expect(point).toBeGreaterThanOrEqual(100);
      expect(point).toBeLessThanOrEqual(100_000);
    }
  });
});

describe("Dice", () => {
  it("возвращает грань от 1 до 6", () => {
    for (let nonce = 0; nonce < 1000; nonce++) {
      const value = diceNumber({ ...seed, nonce });

      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });

  it("теоретический возврат до округления — 99%", () => {
    expect(5.94 / 6).toBeCloseTo(0.99, 10);
  });
});

describe("Выплаты", () => {
  it("использует целочисленные расчёты", () => {
    expect(payout(1000, 150)).toBe(1500);
    expect(payout(1000, 594)).toBe(5940);
    expect(payout(10, 101)).toBe(10);
  });

  it("проигрыш не начисляет кредитов", () => {
    expect(payout(1000, 0)).toBe(0);
  });

  it("отклоняет отрицательные выплаты", () => {
    expect(() => payout(-100, 200)).toThrow();
    expect(() => payout(100, -200)).toThrow();
  });
});

describe("Валидация игровых запросов", () => {
  it("отклоняет отрицательную ставку", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: -1,
      face: 3,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет дробные минимальные единицы", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 10.5,
      face: 3,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет превышение максимума", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 100001,
      face: 3,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет неверный сектор рулетки", () => {
    expect(actionSchema.safeParse({
      type: "roulette",
      amount: 100,
      nonce: 0,
      choice: {
        kind: "straight",
        value: 37
      }
    }).success).toBe(false);
  });

  it("отклоняет несуществующую грань кубика", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 100,
      face: 7,
      nonce: 0
    }).success).toBe(false);
  });

  it("отклоняет некорректный авто-вывод", () => {
    expect(actionSchema.safeParse({
      type: "crash",
      amount: 100,
      roundId: "round",
      autoCashout: 99
    }).success).toBe(false);
  });

  it("принимает корректную ставку", () => {
    expect(actionSchema.safeParse({
      type: "dice",
      amount: 1000,
      face: 6,
      nonce: 0
    }).success).toBe(true);
  });
});
```

---

# Этап 19. Агент 5 — Документация

## Файл: `README.md`

````markdown
# NEON ORBIT

Локальная многопользовательская демонстрационная 3D-аркада
с виртуальными кредитами.

## Возможности

- Crash с серверными раундами.
- Европейская рулетка.
- Mines 5×5.
- Dice.
- Процедурная Three.js-графика.
- Процедурное Web Audio API.
- Общий чат.
- Лента выигрышей.
- Provably Fair.
- SQLite и Prisma.

## Требования

- Node.js 22 LTS.
- npm 10 или новее.
- Современный браузер с WebGL 2.
- Интернет для первоначальной установки npm-зависимостей.

Для работы приложения после установки внешние медиафайлы
или платные API не требуются.

## Первый запуск

В корне проекта:

```bash
npm run setup
npm run dev
```

Или одной командой:

```bash
npm run setup && npm run dev
```

Открыть:

http://127.0.0.1:3000

## Повторный запуск

```bash
npm run dev
```

## Production-сборка

```bash
npm run build
npm start
```

Production-сервер использует тот же custom server с Socket.IO.

## Проверки

```bash
npm run typecheck
npm test
npm run build
```

Все проверки последовательно:

```bash
npm run check
```

## База данных

SQLite создаётся автоматически при первоначальном setup.

Расположение:

```text
prisma/neon.db
```

Просмотр данных:

```bash
npm run db:studio
```

Синхронизация схемы:

```bash
npm run db:push
```

Создание версионируемой миграции в процессе разработки:

```bash
npm run db:migrate -- --name init
```

## Конфигурация

```dotenv
DATABASE_URL="file:./neon.db"
PORT=3000
HOST=127.0.0.1
```

## Игровая валюта

На старте каждому анонимному профилю начисляется:

10 000 DEMO

Кран начисляет:

1 000 DEMO раз в 60 секунд.

Минимальная ставка:

0.10 DEMO

Максимальная ставка:

1 000 DEMO

## Профиль

Локальный браузер генерирует случайный 256-битный токен.

На сервере сохраняется SHA-256 токена.

Токен хранится в localStorage.

Очистка localStorage приведёт к созданию нового профиля.
Восстановление старого профиля без токена не предусмотрено.

Не передавайте токен другим пользователям.

## Crash

WAITING — 5 секунд.

FLYING — экспоненциальный рост множителя.

CRASHED — 3 секунды.

Сервер обновляет состояние с целевой частотой 20 Hz.

Авто-вывод рассчитывается сервером даже при отключённом браузере.

При перезапуске сервер возвращает активные ставки прерванного
Crash-раунда.

## Mines

При старте сервер создаёт поле 5×5.

Клиент получает только количество мин и уже открытые безопасные
клетки.

Позиции мин раскрываются после завершения партии в Provably Fair.

## Provably Fair

1. Открыть панель ShieldCheck.
2. Сохранить предварительный Server Seed Hash.
3. Выполнить игровое действие.
4. Дождаться окончания раунда.
5. Выбрать раунд в истории.
6. Сравнить предварительный хэш.
7. Проверить результат локальным SHA-256-алгоритмом.

Проверка выполняется клиентским кодом в shared/fair.ts.

## API

Проверка доступности приложения:

```bash
curl http://127.0.0.1:3000/api/health
```

Пример ответа:

```json
{
  "ok": true,
  "mode": "demo",
  "players": 1
}
```

## Архитектурные ограничения

Проект рассчитан на локальное использование одним серверным
Node.js-процессом.

Нет интеграции с денежными платежами.

Нет денежных депозитов и вывода средств.

Анонимная авторизация не предназначена для публичного
промышленного сервиса.

Для масштабирования потребуется отдельная архитектура
распределённой координации игровых раундов и транзакций.
````

---

# Этап 20. Агент 5 — Статический аудит и приёмка

## 20.1. Проверка структуры и зависимостей

| Проверка | Статус |
|---|---|
| Next.js App Router | Реализовано в исходниках |
| TypeScript strict mode | Настроено |
| Tailwind CSS | Настроено |
| Zustand | Реализовано |
| Lucide Icons | Подключено |
| Three.js | Подключено |
| React Three Fiber | Подключено |
| Drei | Подключено |
| Bloom | Подключено |
| Web Audio API | Реализовано |
| Express | Реализовано |
| Socket.IO | Реализовано |
| Prisma | Схема и запросы предоставлены |
| SQLite | Настроено |
| Платные API | Не используются |
| Внешние 3D-модели | Не используются |
| Внешние аудиофайлы | Не используются |
| Внешние изображения | Не используются |
| Unit-тесты | Написаны |
| README | Предоставлен |

## 20.2. Проверка граничных случаев

| Сценарий | Механизм обработки |
|---|---|
| Отрицательная ставка | Zod + проверка размера |
| Нулевая ставка | Минимальный лимит |
| Слишком большая ставка | Максимальный лимит |
| Ставка выше баланса | Условный `updateMany` |
| Двойной клик Dice | Одноразовый nonce |
| Двойной клик Roulette | Одноразовый nonce |
| Две ставки в Crash | Уникальный индекс |
| Двойной cashout | Условный статус ACTIVE |
| Повторный Faucet | Серверный cooldown |
| Повторное открытие Mines | Проверка клетки и revision |
| Параллельная партия Mines | Проверка активной ставки |
| Переподключение | Получение player snapshot |
| Отключение во время Crash | Сервер продолжает раунд |
| Авто-вывод при отключении | Обрабатывается сервером |
| Перезапуск сервера | Возврат активных Crash-ставок |
| Запрос активного Server Seed | Доступ только к FINISHED |
| HTML в сообщении чата | React-рендеринг текстового содержимого |
| Слишком большое сообщение | Ограничение длины |
| Отсутствие WebGL | Fallback-интерфейс |

Это проверка предусмотренных механизмов по исходному коду, а не результаты интеграционного прогона.

## 20.3. Фактический статус автоматических проверок

| Команда | Статус |
|---|---|
| `npm install` | Не запускалась |
| `prisma generate` | Не запускалась |
| `prisma db push` | Не запускалась |
| `tsc --noEmit` | Не запускалась |
| `vitest run` | Не запускалась |
| `next build` | Не запускалась |
| Проверка WebGL в браузере | Не проводилась |
| Нагрузочный тест Socket.IO | Не проводился |
| Интеграционный тест конкурентных транзакций | Не проводился |

---

# Итоговый отчёт команды

## Реализованный объём

Предоставлен исходный код единого проекта, включающий:

- **4 игровых движка** с серверным определением результата.
- **4 процедурные 3D-сцены**.
- Серверный Crash-цикл.
- Систему виртуальных кредитов.
- SQLite и Prisma.
- Real-time синхронизацию.
- Предварительную публикацию хэшей и проверку результатов.
- Локальные анонимные профили.
- Процедурные звуковые эффекты.
- Адаптивный dark-mode интерфейс.
- Интерактивную рулетку.
- Чат и ленту выигрышей.
- Автоматизированные математические тесты.
- Конфигурацию запуска и документацию.

## Что ещё отделяет эту реализацию от полной AAA-приёмки

Несмотря на объём предоставленного кода, некоторые требования реализованы в упрощённом виде:

- Физика кубика заменена детерминированной анимацией.
- Деревянный обод рулетки выполнен PBR-материалом без процедурных древесных волокон.
- Шарик рулетки использует вычисляемую траекторию и имитацию отскока.
- В Mines нет полноценного взрыва частиц и последовательного раскрытия всех мин.
- В рулетке предусмотрена одна зона ставки на вращение.
- Результаты мгновенных игр поступают в UI до завершения декоративной анимации.
- Нет автоматизированных браузерных E2E-тестов.
- Нет подтверждения фактической совместимости установленных npm-пакетов и успешной сборки.
- Для первичной инициализации SQLite используется `prisma db push`, а не поставляемая вместе с проектом история миграций.

**Корректный статус проекта — исходная реализация демо-приложения, подготовленная к локальной сборке и дальнейшей технической приёмке.** Называть её полностью протестированным AAA-релизом до реального запуска было бы преждевременно.

## Команды запуска

После сохранения файлов согласно дереву проекта:

```bash
npm run setup && npm run dev
```

Адрес приложения:

```text
http://127.0.0.1:3000
```

Полная последовательность автоматических проверок:

```bash
npm run check
```

Запуск production-версии после успешной проверки:

```bash
npm start
```