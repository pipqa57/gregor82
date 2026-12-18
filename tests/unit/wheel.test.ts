import {
  describe,
  expect,
  it,
} from "vitest";

import { wheelSectors } from "@orbit/shared";

import {
  TAU,
  createWheelMotion,
  normalizeAngle,
  sampleWheel,
} from "../../apps/web/components/games/wheel/motion";

const sizes = [24, 32] as const;

const risks = [
  "LOW",
  "MEDIUM",
  "HIGH",
] as const;

describe("Wheel", () => {
  for (const size of sizes) {
    for (const risk of risks) {
      it(`${size}/${risk}: билеты и RTP`, () => {
        const sectors = wheelSectors(size, risk);

        expect(sectors).toHaveLength(size);

        let tickets = 0;
        let angle = 0;
        let payout = 0;

        for (const sector of sectors) {
          expect(sector.tickets).toBeGreaterThan(0);

          tickets += sector.tickets;

          angle +=
            sector.endAngle - sector.startAngle;

          payout +=
            sector.tickets * sector.multiplier;

          expect(
            sector.endAngle - sector.startAngle,
          ).toBeCloseTo(
            TAU * sector.tickets / 10000,
            10,
          );
        }

        expect(tickets).toBe(10000);

        expect(angle).toBeCloseTo(TAU, 10);

        expect(
          payout / 10000 / 10000,
        ).toBeCloseTo(0.99, 10);
      });

      it(`${size}/${risk}: все остановки под указателем`, () => {
        const sectors = wheelSectors(size, risk);

        for (const sector of sectors) {
          for (const start of [
            0,
            1.4,
            Math.PI,
            5.9,
          ]) {
            const motion = createWheelMotion(
              start,
              sector,
              1000,
              7800,
            );

            const pose = {
              angle: 0,
              speed: 0,
              progress: 0,
            };

            let previous = start;

            for (let t = 1000; t <= 7800; t += 50) {
              sampleWheel(motion, t, pose);

              expect(
                pose.angle + 1e-9,
              ).toBeGreaterThanOrEqual(previous);

              previous = pose.angle;
            }

            sampleWheel(motion, 7800, pose);

            const pointer = normalizeAngle(
              pose.angle + sector.centerAngle,
            );

            expect(pointer).toBeCloseTo(
              Math.PI / 2,
              9,
            );

            expect(pose.speed).toBe(0);

            expect(pose.progress).toBe(1);
          }
        }
      });
    }
  }
});
