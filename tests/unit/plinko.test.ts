import {
  describe,
  expect,
  it,
} from "vitest";

import {
  plinkoProbability,
  plinkoTable,
  playPlinko,
} from "@orbit/shared";

import {
  boardSpacing,
  createBallTrack,
  pinX,
  sampleBall,
  type BallPose,
} from "../../apps/web/components/games/plinko/trajectory";

const rowsList = [8, 12, 16] as const;

const risks = [
  "LOW",
  "MEDIUM",
  "HIGH",
] as const;

describe("Plinko", () => {
  for (const rows of rowsList) {
    for (const risk of risks) {
      it(`таблица ${rows} / ${risk}`, () => {
        const table = plinkoTable(rows, risk);

        expect(table).toHaveLength(rows + 1);

        let probability = 0;
        let expected = 0;

        for (let i = 0; i <= rows; i++) {
          expect(table[i]).toBe(table[rows - i]);

          const p = plinkoProbability(rows, i);

          probability += p;

          expected += p * table[i] / 10000;
        }

        expect(probability).toBeCloseTo(1, 12);

        expect(expected).toBeLessThanOrEqual(
          0.99000001,
        );

        expect(expected).toBeGreaterThanOrEqual(
          0.98989999,
        );
      });

      it(`путь и координата ${rows} / ${risk}`, () => {
        for (let nonce = 0; nonce < 12; nonce++) {
          const result = playPlinko(
            {
              serverSeed: "cd".repeat(32),
              clientSeed: "plinko-test",
              nonce,
            },
            {
              rows,
              risk,
              amount: 1000,
              count: 32,
            },
          );

          expect(result.balls).toHaveLength(32);

          for (const ball of result.balls) {
            expect(ball.path).toHaveLength(rows);

            const bucket = ball.path.reduce<number>(
              (sum, bit) => sum + bit,
              0,
            );

            expect(bucket).toBe(ball.bucket);

            expect(ball.multiplier).toBe(
              result.table[bucket],
            );

            const track = createBallTrack(
              "test-job",
              1000,
              rows,
              ball,
            );

            const pose: BallPose = {
              x: 0,
              y: 0,
              z: 0,
              segment: -1,
              scale: 1,
              visible: false,
            };

            sampleBall(
              track,
              track.impactsAt,
              pose,
            );

            expect(pose.x).toBeCloseTo(
              pinX(
                rows,
                bucket,
                boardSpacing(rows),
              ),
              5,
            );

            sampleBall(
              track,
              track.endsAt,
              pose,
            );

            expect(pose.visible).toBe(false);
          }
        }
      });
    }
  }
});
