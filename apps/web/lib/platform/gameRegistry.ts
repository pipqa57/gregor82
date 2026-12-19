import {
  GAMES,
  type Game,
} from "@orbit/shared";

import {
  GAME_CATALOG,
} from "./catalog";

export const GAME_ROUTE_ORDER = [
  "CRASH",
  "ROULETTE",
  "SLOTS",
  "PLINKO",
  "MINES",
  "WHEEL",
  "DICE",
] as const satisfies readonly Game[];

export function assertGameRegistry(): void {
  const shared = new Set<Game>(GAMES);

  const routes = new Set<Game>(
    GAME_ROUTE_ORDER,
  );

  const slugs = new Set<string>();

  if (routes.size !== GAMES.length) {
    throw new Error(
      "Количество маршрутов не совпадает со списком игр",
    );
  }

  for (const game of GAMES) {
    const descriptor = GAME_CATALOG[game];

    if (!descriptor) {
      throw new Error(
        `Для ${game} отсутствует описание`,
      );
    }

    if (!routes.has(game)) {
      throw new Error(
        `Для ${game} отсутствует маршрут`,
      );
    }

    if (descriptor.id !== game) {
      throw new Error(
        `Неверный идентификатор ${game}`,
      );
    }

    if (
      !/^[a-z0-9-]+$/.test(descriptor.slug)
    ) {
      throw new Error(
        `Некорректный slug: ${descriptor.slug}`,
      );
    }

    if (slugs.has(descriptor.slug)) {
      throw new Error(
        `Дублирующийся slug: ${descriptor.slug}`,
      );
    }

    slugs.add(descriptor.slug);
  }

  for (const route of GAME_ROUTE_ORDER) {
    if (!shared.has(route)) {
      throw new Error(
        `Неизвестная игра: ${route}`,
      );
    }
  }
}
