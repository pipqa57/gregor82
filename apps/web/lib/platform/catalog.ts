import {
  Rocket,
  CircleDot,
  Triangle,
  Gem,
  Disc3,
  Dices,
  Cherry,

  type LucideIcon,
} from "lucide-react";

import {
  SLOT_RTP,
  SLOT_SCATTER_PAYTABLE,
  slotPayoutDescriptions,
} from "@orbit/shared";

import type { Game } from "@orbit/shared";

export interface GameDescriptor {
  id: Game;

  slug: string;

  name: string;

  subtitle: string;

  category: string;

  accent: string;

  secondary: string;

  icon: LucideIcon;

  badge: string;

  rules: string[];

  payouts: string[];
}

export const GAME_CATALOG = {
  CRASH: {
    id: "CRASH",

    slug: "crash",

    name: "Crash",

    subtitle: "Orbital Ascent",

    category: "Live Multiplayer",

    accent: "#55E8FF",

    secondary: "#6255EA",

    icon: Rocket,

    badge: "LIVE",

    rules: [
      "Ставка принимается до старта ракеты.",
      "Во время полёта множитель увеличивается.",
      "Заберите выплату до момента падения.",
      "Доступны две независимые позиции.",
      "Автовывод должен быть достигнут до точки падения.",
    ],

    payouts: [
      "Выплата равна ставке, умноженной на коэффициент вывода.",
      "Предельный множитель — 1000×.",
      "При падении до вывода ставка проигрывает.",
    ],
  },

  ROULETTE: {
    id: "ROULETTE",

    slug: "roulette",

    name: "Roulette",

    subtitle: "European Royale",

    category: "Classic Table",

    accent: "#FFD28A",

    secondary: "#A34936",

    icon: CircleDot,

    badge: "RTP 97.30%",

    rules: [
      "Европейское колесо содержит 37 чисел.",
      "Выберите номинал фишки и установите ставки.",
      "Можно размещать ставки сразу на нескольких позициях.",
      "Суммарная выплата зависит от всех выигравших позиций.",
    ],

    payouts: [
      "Одно число — 36×.",
      "Два соседних числа — 18×.",
      "Дюжина или колонка — 3×.",
      "Цвет, чётность или диапазон — 2×.",
      "Ноль не входит во внешние ставки.",
    ],
  },

  PLINKO: {
    id: "PLINKO",

    slug: "plinko",

    name: "Plinko",

    subtitle: "Quantum Cascade",

    category: "Physics",

    accent: "#B681FF",

    secondary: "#5941DC",

    icon: Triangle,

    badge: "8–16 ROWS",

    rules: [
      "Выберите количество рядов и уровень риска.",
      "Каждый шар получает независимый путь.",
      "Можно запускать несколько партий одновременно.",
    ],

    payouts: [
      "Множитель указан под каждым приёмником.",
      "Стоимость партии равна ставке на шар × количество шаров.",
      "Результат партии — сумма всех выплат.",
    ],
  },

  MINES: {
    id: "MINES",

    slug: "mines",

    name: "Mines",

    subtitle: "Cyber Vault",

    category: "Strategy",

    accent: "#46F2AD",

    secondary: "#137A74",

    icon: Gem,

    badge: "5 × 5",

    rules: [
      "Выберите количество мин от 1 до 24.",
      "Открывайте безопасные ячейки.",
      "Каждый найденный кристалл повышает множитель.",
      "Забрать выплату можно до открытия мины.",
    ],

    payouts: [
      "Множитель зависит от количества мин и открытых ячеек.",
      "Collect без открытых ячеек возвращает ставку.",
      "Открытие мины завершает раунд с нулевой выплатой.",
    ],
  },

  WHEEL: {
    id: "WHEEL",

    slug: "wheel",

    name: "Cyber Wheel",

    subtitle: "Cyber Reactor",

    category: "Instant",

    accent: "#9B8AFF",

    secondary: "#3A51D5",

    icon: Disc3,

    badge: "50× MAX",

    rules: [
      "Выберите барабан на 24 или 32 сектора.",
      "Установите уровень риска.",
      "Результат определяет сектор под указателем.",
    ],

    payouts: [
      "Возможные множители: 0×, 1×, 2× и 50×.",
      "Ширина каждого сектора соответствует его вероятности.",
    ],
  },

  DICE: {
    id: "DICE",

    slug: "dice",

    name: "Neon Dice",

    subtitle: "Crystal Dynamics",

    category: "Probability",

    accent: "#FF718D",

    secondary: "#8254E4",

    icon: Dices,

    badge: "2 DICE",

    rules: [
      "Используются две шестигранные кости.",
      "Выберите условие больше или меньше порога.",
      "Сравнивается сумма обеих костей.",
      "Равенство порогу считается проигрышем.",
    ],

    payouts: [
      "Всего существует 36 равновероятных комбинаций.",
      "Коэффициент зависит от числа выигрышных комбинаций.",
    ],
  },
  SLOTS: {
    id: "SLOTS",
    slug: "slots",
    name: "Cyber Slots",
    subtitle: "Neon Fortune",
    category: "Slots",
    accent: "#FF79BB",
    secondary: "#A780FF",
    icon: Cherry,
    badge: "NEW",
    rules: [
      "Пять барабанов, три ряда и десять фиксированных линий.",
      "Общая ставка распределяется поровну между линиями.",
      "Совпадения оплачиваются слева направо.",
      "WILD заменяет обычные символы, кроме SCATTER.",
      "Приоритет имеет наиболее длинная комбинация. При равной длине — более высокая выплата.",
      "Три и более SCATTER активируют мгновенный бонус.",
      "TURBO изменяет скорость анимации, но не вероятность выпадения символов.",
    ],
    payouts: [
      ...slotPayoutDescriptions(),
      `SCATTER: ${SLOT_SCATTER_PAYTABLE[3]}× / ${SLOT_SCATTER_PAYTABLE[4]}× / ${SLOT_SCATTER_PAYTABLE[5]}× общей ставки.`,
      `Теоретический RTP — ${(SLOT_RTP * 100).toFixed(1)}%.`,
    ],
  },
} satisfies Record<Game, GameDescriptor>;

export const PLATFORM_GAMES: GameDescriptor[] =
  Object.values(GAME_CATALOG);

export function gameHref(game: Game): string {
  return `/games/${GAME_CATALOG[game].slug}`;
}

export function findGame(
  slug: string,
): GameDescriptor | null {
  return PLATFORM_GAMES.find(
    (game) => game.slug === slug,
  ) ?? null;
}
