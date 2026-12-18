import {
  createHash,
  createHmac,
} from "node:crypto";

import {
  describe,
  expect,
  it,
} from "vitest";

import {
  FAIR_VERSION,
  GAMES,
  commitment,
  fairBlock,
} from "@orbit/shared";

const seed = {
  serverSeed: "ab".repeat(32),

  clientSeed: "orbit-independent-test",

  nonce: 731,
};

describe("Provably Fair — HMAC-SHA256", () => {
  it("хеширует исходные байты server seed", () => {
    const expected = createHash("sha256")
      .update(
        Buffer.from(seed.serverSeed, "hex"),
      )
      .digest("hex");

    expect(
      commitment(seed.serverSeed),
    ).toBe(expected);
  });

  it("не путает hex-байты и UTF-8 строку", () => {
    const incorrect = createHash("sha256")
      .update(seed.serverSeed, "utf8")
      .digest("hex");

    expect(
      commitment(seed.serverSeed),
    ).not.toBe(incorrect);
  });

  for (const game of GAMES) {
    it(`независимый HMAC для ${game}`, () => {
      for (let counter = 0; counter < 8; counter++) {
        const payload = JSON.stringify([
          FAIR_VERSION,
          game,
          seed.clientSeed,
          seed.nonce,
          counter,
        ]);

        const expected = createHmac(
          "sha256",
          Buffer.from(seed.serverSeed, "hex"),
        )
          .update(payload, "utf8")
          .digest("hex");

        const actual = Buffer.from(
          fairBlock(seed, game, counter),
        ).toString("hex");

        expect(actual).toBe(expected);
      }
    });
  }

  it("изменение nonce меняет блок", () => {
    const first = fairBlock(
      seed,
      "DICE",
      0,
    );

    const second = fairBlock(
      {
        ...seed,
        nonce: seed.nonce + 1,
      },
      "DICE",
      0,
    );

    expect(
      Buffer.from(first).equals(Buffer.from(second)),
    ).toBe(false);
  });

  it("изменение client seed меняет блок", () => {
    const first = fairBlock(
      seed,
      "MINES",
      0,
    );

    const second = fairBlock(
      {
        ...seed,
        clientSeed: "different-seed",
      },
      "MINES",
      0,
    );

    expect(
      Buffer.from(first).equals(Buffer.from(second)),
    ).toBe(false);
  });

  it("одинаковый вход воспроизводит результат", () => {
    expect(
      fairBlock(seed, "ROULETTE", 4),
    ).toEqual(
      fairBlock(seed, "ROULETTE", 4),
    );
  });
});
