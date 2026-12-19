import {
  test,

  expect,
} from "@playwright/test";

const screens = [
  {
    width: 1920,

    height: 1080,
  },

  {
    width: 1440,

    height: 900,
  },

  {
    width: 1024,

    height: 768,
  },

  {
    width: 390,

    height: 844,
  },
];

for (const screen of screens) {
  test(
    `Crash HUD не перекрывает корпус ${screen.width}×${screen.height}`,

    async ({ page }) => {
      await page.setViewportSize(screen);

      await page.goto("/games/crash");

      await expect(
        page.getByTestId("crash-hud"),
      ).toBeVisible();

      await expect(
        page.getByTestId("orbit-app"),
      ).toHaveAttribute(
        "data-connection",

        "ONLINE",
      );

      const deadline = Date.now() + 30000;

      let measured = 0;

      let flyingSamples = 0;

      while (
        Date.now() < deadline &&
        flyingSamples < 25
      ) {
        const sample = await page.evaluate(() => {
          const source = window as Window & {
            __ORBIT_CRASH_ROCKET__?: {
              left: number;

              top: number;

              right: number;

              bottom: number;

              timestamp: number;
            };
          };

          const rocket =
            source.__ORBIT_CRASH_ROCKET__;

          const hud = document.querySelector(
            '[data-testid="crash-hud"]',
          );

          if (!rocket || !hud) {
            return null;
          }

          if (
            performance.now() -
              rocket.timestamp > 350
          ) {
            return null;
          }

          const rect =
            hud.getBoundingClientRect();

          const intersectionWidth = Math.max(
            0,

            Math.min(
              rect.right,

              rocket.right,
            ) -
            Math.max(
              rect.left,

              rocket.left,
            ),
          );

          const intersectionHeight = Math.max(
            0,

            Math.min(
              rect.bottom,

              rocket.bottom,
            ) -
            Math.max(
              rect.top,

              rocket.top,
            ),
          );

          return {
            intersection:
              intersectionWidth *
              intersectionHeight,

            phase:
              hud.getAttribute("data-phase"),

            rocket,

            hud: {
              left: rect.left,

              right: rect.right,

              top: rect.top,

              bottom: rect.bottom,
            },
          };
        });

        if (sample) {
          measured++;

          expect(
            sample.intersection,

            JSON.stringify(sample),
          ).toBe(0);

          if (sample.phase === "FLYING") {
            flyingSamples++;
          }
        }

        await page.waitForTimeout(200);
      }

      expect(measured).toBeGreaterThan(0);

      expect(flyingSamples).toBeGreaterThan(0);
    },
  );
}
