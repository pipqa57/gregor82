import {
  describe,
  expect,
  it,
} from "vitest";

import {
  SLOT_STRIPS,
  SLOT_STRIP_LENGTH,
  slotColumn,
} from "@orbit/shared";

import {
  SLOT_ANGLE,
  stopAngle,
} from "../../apps/web/components/games/slots/slotGeometry";

const TAU = Math.PI * 2;

function wrap(value: number): number {
  return ((value % TAU) + TAU) % TAU;
}

function visibleTextureIndex(
  stop: number,
  row: number,
): number {
  const rotation = stopAngle(stop);

  const visibleAngle =
    (1 - row) * SLOT_ANGLE;

  const textureAngle = wrap(
    rotation + visibleAngle,
  );

  return Math.floor(
    textureAngle / SLOT_ANGLE,
  );
}

function textureSymbol(
  reel: number,
  textureIndex: number,
) {
  const stripIndex =
    (SLOT_STRIP_LENGTH - textureIndex) %
    SLOT_STRIP_LENGTH;

  return SLOT_STRIPS[reel]![stripIndex];
}

describe("Slots cylinder orientation", () => {
  it("проверяет все 240 видимых положений", () => {
    for (let reel = 0; reel < 5; reel++) {
      for (
        let stop = 0;
        stop < SLOT_STRIP_LENGTH;
        stop++
      ) {
        const expected = slotColumn(
          reel,
          stop,
        );

        for (let row = 0; row < 3; row++) {
          const textureIndex =
            visibleTextureIndex(stop, row);

          const actual = textureSymbol(
            reel,
            textureIndex,
          );

          expect(actual).toBe(expected[row]);
        }
      }
    }
  });

  it("центры символов находятся в центре UV-ячеек", () => {
    for (
      let stop = 0;
      stop < SLOT_STRIP_LENGTH;
      stop++
    ) {
      const angle = wrap(
        stopAngle(stop),
      );

      const cell = angle / SLOT_ANGLE;

      const fraction =
        cell - Math.floor(cell);

      expect(fraction).toBeCloseTo(
        0.5,
        10,
      );
    }
  });
});
