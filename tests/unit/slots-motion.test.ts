import {
  describe,
  expect,
  it,
} from "vitest";

import {
  resolveSlotStops,
  type SlotStops,
} from "@orbit/shared";

import {
  createSlotMotionPlan,
  sampleReelAngle,
  INITIAL_SLOT_STOPS,
} from "../../apps/web/components/games/slots/slotMotion";

import {
  stopAngle,
} from "../../apps/web/components/games/slots/slotGeometry";

describe("Slots cinematic motion", () => {
  it("каждый барабан заканчивает точно на серверном индексе", () => {
    for (let target = 0; target < 16; target++) {
      const stops: SlotStops = [
        target,
        target,
        target,
        target,
        target,
      ];

      const result = resolveSlotStops(
        stops,
        1000,
      );

      for (const turbo of [false, true]) {
        const plan = createSlotMotionPlan(
          result,
          INITIAL_SLOT_STOPS,
          turbo,
        );

        for (let reel = 0; reel < 5; reel++) {
          const angle = sampleReelAngle(
            plan,
            reel,
            plan.duration,
          );

          expect(angle).toBeCloseTo(
            stopAngle(target),
            12,
          );
        }
      }
    }
  });

  it("начинает движение с обратного замаха", () => {
    const result = resolveSlotStops(
      [3, 4, 5, 6, 7],
      1000,
    );

    const plan = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      false,
    );

    const start = sampleReelAngle(plan, 0, 0);

    const windup = sampleReelAngle(
      plan,
      0,
      100,
    );

    expect(windup).toBeLessThan(start);
  });

  it("останавливается строго слева направо", () => {
    const result = resolveSlotStops(
      [0, 0, 0, 0, 0],
      1000,
    );

    const plan = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      false,
    );

    for (let reel = 1; reel < 5; reel++) {
      expect(
        plan.stopTimes[reel]! -
          plan.stopTimes[reel - 1]!,
      ).toBe(250);
    }
  });

  it("включает suspense после двух видимых SCATTER", () => {
    const result = resolveSlotStops(
      [6, 12, 0, 0, 0],
      1000,
    );

    const plan = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      false,
    );

    expect(plan.suspenseReel).toBe(1);

    expect(plan.suspenseAt).not.toBeNull();

    expect(
      plan.stopTimes[2] -
        plan.stopTimes[1],
    ).toBe(1150);
  });

  it("не создаёт suspense, если второй SCATTER последний", () => {
    const result = resolveSlotStops(
      [6, 0, 0, 0, 10],
      1000,
    );

    const plan = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      false,
    );

    expect(plan.suspenseAt).toBeNull();
  });

  it("турбо не меняет итоговый результат", () => {
    const result = resolveSlotStops(
      [5, 3, 13, 9, 11],
      1000,
    );

    const normal = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      false,
    );

    const turbo = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      true,
    );

    expect(turbo.to).toEqual(normal.to);

    expect(turbo.duration).toBeLessThan(
      normal.duration,
    );
  });

  it("все промежуточные углы конечны", () => {
    const result = resolveSlotStops(
      [6, 12, 9, 4, 10],
      1000,
    );

    const plan = createSlotMotionPlan(
      result,
      INITIAL_SLOT_STOPS,
      false,
    );

    for (
      let elapsed = 0;
      elapsed <= plan.duration + 100;
      elapsed += 8
    ) {
      for (let reel = 0; reel < 5; reel++) {
        expect(
          Number.isFinite(
            sampleReelAngle(plan, reel, elapsed),
          ),
        ).toBe(true);
      }
    }
  });
});
