import type { Game } from "@orbit/shared";

import {
  Rocket,
  Disc3,
  GitFork,
  Gem,
  Aperture,
  Dices,
  type LucideIcon,
} from "lucide-react";

export interface GameMeta {
  id: Game;

  title: string;
  subtitle: string;

  description: string;

  icon: LucideIcon;

  color: string;
  secondary: string;

  category: string;
}

export const GAME_META: Record<Game, GameMeta> = {
  CRASH: {
    id: "CRASH",

    title: "Rocket",
    subtitle: "Орбитальный полёт",

    description:
      "Заберите множитель до разрушения ракеты.",

    icon: Rocket,

    color: "#55E8FF",
    secondary: "#645CFF",

    category: "Мультиплеер",
  },

  ROULETTE: {
    id: "ROULETTE",

    title: "Roulette",
    subtitle: "Европейская рулетка",

    description:
      "37 секторов и комбинации ставок на одном столе.",

    icon: Disc3,

    color: "#FFD28A",
    secondary: "#A07133",

    category: "Классика",
  },

  PLINKO: {
    id: "PLINKO",

    title: "Plinko",
    subtitle: "Каскад энергии",

    description:
      "Запускайте светящиеся сферы по пирамиде контактов.",

    icon: GitFork,

    color: "#AC8AFF",
    secondary: "#FC60B9",

    category: "Мультизапуск",
  },

  MINES: {
    id: "MINES",

    title: "Mines",
    subtitle: "Cyber Vault",

    description:
      "Открывайте кристаллы и избегайте скрытых мин.",

    icon: Gem,

    color: "#46F2AD",
    secondary: "#109C9B",

    category: "Стратегия",
  },

  WHEEL: {
    id: "WHEEL",

    title: "Wheel",
    subtitle: "Киберколесо",

    description:
      "Вертикальный барабан с секторами множителей.",

    icon: Aperture,

    color: "#FF8479",
    secondary: "#C349FD",

    category: "Множители",
  },

  DICE: {
    id: "DICE",

    title: "Dice",
    subtitle: "Кристальные кости",

    description:
      "Два кубика, сумма граней и выбранная вероятность.",

    icon: Dices,

    color: "#77B8FF",
    secondary: "#5256FF",

    category: "Вероятность",
  },
};

export const GAME_LIST = Object.values(GAME_META);
