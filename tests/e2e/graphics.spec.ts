import {
  test,
  expect,
  openGame,
} from "./fixtures";

const games = [
  "CRASH",
  "ROULETTE",
  "PLINKO",
  "MINES",
  "WHEEL",
  "DICE",
] as const;

for (const game of games) {
  test(`${game}: Canvas создаётся`, async ({
    orbit,
  }) => {
    await openGame(orbit, game);

    const canvas = orbit.locator(
      ".orbit-stage canvas",
    ).first();

    await expect(canvas).toBeVisible();

    const dimensions = await canvas.evaluate(
      (element) => {
        const target =
          element as HTMLCanvasElement;

        return {
          width: target.width,
          height: target.height,

          contextAvailable: Boolean(
            target.getContext("webgl2"),
          ),
        };
      },
    );

    expect(dimensions.width).toBeGreaterThan(100);

    expect(dimensions.height).toBeGreaterThan(100);

    expect(dimensions.contextAvailable).toBe(true);
  });
}

test("Мобильная страница не выходит за ширину экрана", async ({
  orbit,
}) => {
  await orbit.setViewportSize({
    width: 390,
    height: 844,
  });

  for (const game of games) {
    await openGame(orbit, game);

    const overflow = await orbit.evaluate(() => {
      return (
        document.documentElement.scrollWidth -
        window.innerWidth
      );
    });

    expect(overflow).toBeLessThanOrEqual(2);
  }
});

test("Mines работает без WebGL", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const prototype = HTMLCanvasElement.prototype;

    const original = prototype.getContext;

    Object.defineProperty(prototype, "getContext", {
      configurable: true,

      value: function (
        this: HTMLCanvasElement,
        type: string,
        ...args: unknown[]
      ) {
        if (
          type === "webgl" ||
          type === "webgl2" ||
          type === "experimental-webgl"
        ) {
          return null;
        }

        return Reflect.apply(
          original,
          this,
          [type, ...args],
        );
      },
    });
  });

  await page.goto("/");

  await expect(
    page.getByTestId("orbit-app"),
  ).toHaveAttribute(
    "data-connection",
    "ONLINE",
  );

  await openGame(page, "MINES");

  await page.getByTestId("mines-start").click();

  await expect(
    page.getByTestId("mines-collect"),
  ).toBeEnabled();

  await page.getByRole("button", {
    name: "1",
    exact: true,
  }).first().click();

  await expect(
    page.getByTestId("orbit-app"),
  ).toBeVisible();
});
