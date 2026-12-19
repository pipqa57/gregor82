import {
  test,
  expect,
} from "@playwright/test";

const viewports = [
  {
    name: "Compact mobile",
    width: 360,
    height: 740,
  },
  {
    name: "iPhone",
    width: 390,
    height: 844,
  },
  {
    name: "Tablet",
    width: 768,
    height: 1024,
  },
  {
    name: "Laptop",
    width: 1366,
    height: 768,
  },
  {
    name: "Desktop",
    width: 1920,
    height: 1080,
  },
  {
    name: "UltraWide",
    width: 2560,
    height: 1080,
  },
];

const routes = [
  "/",
  "/games/crash",
  "/games/roulette",
  "/games/slots",
  "/games/plinko",
  "/games/mines",
  "/games/wheel",
  "/games/dice",
  "/profile",
  "/leaderboard",
  "/fairness",
];

for (const viewport of viewports) {
  test.describe(viewport.name, () => {
    test.use({
      viewport: {
        width: viewport.width,
        height: viewport.height,
      },
    });

    for (const route of routes) {
      test(`${route} — нет горизонтального переполнения`, async ({
        page,
      }) => {
        await page.goto(route);

        await expect(
          page.getByTestId("orbit-app"),
        ).toHaveAttribute(
          "data-connection",
          "ONLINE",
          {
            timeout: 25_000,
          },
        );

        await page.evaluate(async () => {
          await document.fonts.ready;
        });

        const dimensions = await page.evaluate(
          () => ({
            pageWidth:
              document.documentElement.scrollWidth,

            viewportWidth:
              document.documentElement.clientWidth,
          }),
        );

        expect(
          dimensions.pageWidth,
        ).toBeLessThanOrEqual(
          dimensions.viewportWidth + 1,
        );
      });
    }

    test("Slots — основные кнопки доступны", async ({
      page,
    }) => {
      await page.goto("/games/slots");

      const spin = page.getByTestId(
        "slots-spin",
      );

      await expect(spin).toBeVisible();

      await spin.scrollIntoViewIfNeeded();

      const box = await spin.boundingBox();

      expect(box).not.toBeNull();

      expect(box!.height).toBeGreaterThanOrEqual(
        44,
      );

      expect(box!.width).toBeGreaterThanOrEqual(
        140,
      );

      expect(box!.x).toBeGreaterThanOrEqual(
        0,
      );

      expect(
        box!.x + box!.width,
      ).toBeLessThanOrEqual(
        viewport.width + 1,
      );
    });
  });
}
