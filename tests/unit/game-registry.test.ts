import {
  describe,
  expect,
  it,
} from "vitest";

import {
  GAMES,
} from "@orbit/shared";

import {
  GAME_CATALOG,
  findGame,
  gameHref,
} from "../../apps/web/lib/platform/catalog";

import {
  GAME_ROUTE_ORDER,
  assertGameRegistry,
} from "../../apps/web/lib/platform/gameRegistry";

describe("Platform game registry", () => {
  it("содержит ровно семь игр", () => {
    expect(GAMES).toHaveLength(7);

    expect(new Set(GAMES).size).toBe(7);
  });

  it("согласован с маршрутизацией", () => {
    expect(
      () => assertGameRegistry(),
    ).not.toThrow();
  });

  it("каждый маршрут имеет уникальный адрес", () => {
    const addresses = GAME_ROUTE_ORDER.map(
      (game) => gameHref(game),
    );

    expect(
      new Set(addresses).size,
    ).toBe(7);
  });

  it.each(GAMES)(
    "%s доступна через findGame",
    (game) => {
      const descriptor = GAME_CATALOG[game];

      expect(
        findGame(descriptor.slug)?.id,
      ).toBe(game);
    },
  );

  it("отклоняет неизвестную игру", () => {
    expect(
      findGame("unknown-game"),
    ).toBeFalsy();
  });
});
