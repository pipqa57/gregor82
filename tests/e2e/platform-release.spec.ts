import {
  test,
  expect,
  type Page,
} from "@playwright/test";

const GAMES = [
  ["CRASH", "crash"],
  ["ROULETTE", "roulette"],
  ["SLOTS", "slots"],
  ["PLINKO", "plinko"],
  ["MINES", "mines"],
  ["WHEEL", "wheel"],
  ["DICE", "dice"],
] as const;

async function waitForOnline(
  page: Page,
): Promise<void> {
  await expect(
    page.getByTestId("orbit-app"),
  ).toHaveAttribute(
    "data-connection",
    "ONLINE",
    {
      timeout: 25_000,
    },
  );
}

async function activeRenderers(
  page: Page,
): Promise<number | null> {
  return page.evaluate(() => {
    const value = window
      .__ORBIT_RENDERERS__?.();

    return value?.active ?? null;
  });
}

test.describe("NEON ORBIT — Release navigation", () => {
  test("семь игр доступны из Lobby", async ({
    page,
  }) => {
    await page.goto("/");

    await waitForOnline(page);

    for (const [game] of GAMES) {
      await expect(
        page.getByTestId(`game-${game}`),
      ).toBeVisible();
    }
  });

  test("постоянный layout не пересоздаёт Socket.IO", async ({
    page,
  }) => {
    let sockets = 0;

    page.on("websocket", (socket) => {
      if (socket.url().includes("/socket.io/")) {
        sockets++;
      }
    });

    await page.goto("/");

    await waitForOnline(page);

    await expect.poll(
      () => sockets,
    ).toBeGreaterThanOrEqual(1);

    const baseline = sockets;

    for (const [game, slug] of GAMES) {
      await page.getByTestId(
        `game-${game}`,
      ).click();

      await expect(page).toHaveURL(
        new RegExp(`/games/${slug}/?$`),
      );

      await expect(
        page.getByTestId(
          `game-page-${game}`,
        ),
      ).toBeVisible();

      await waitForOnline(page);

      expect(sockets).toBe(baseline);

      await page.getByRole(
        "link",
        {
          name: "Лобби",
          exact: true,
        },
      ).first().click();

      await expect(page).toHaveURL(
        /\/$/,
      );

      await waitForOnline(page);

      expect(sockets).toBe(baseline);
    }
  });

  test("одновременно активна максимум одна 3D-сцена", async ({
    page,
  }) => {
    await page.goto("/");

    await waitForOnline(page);

    for (const [game] of GAMES) {
      await page.getByTestId(
        `game-${game}`,
      ).click();

      const module = page.getByTestId(
        "active-game-module",
      );

      await expect(module).toBeVisible();

      await expect.poll(async () => {
        return module.locator("canvas").count();
      }).toBeLessThanOrEqual(1);

      await expect.poll(async () => {
        const active = await activeRenderers(
          page,
        );

        return active ?? 0;
      }).toBeLessThanOrEqual(1);

      await page.getByRole(
        "link",
        {
          name: "Лобби",
          exact: true,
        },
      ).first().click();

      await expect.poll(async () => {
        return page.locator(
          "[data-testid=active-game-module] canvas",
        ).count();
      }).toBe(0);

      await expect.poll(async () => {
        return (
          await activeRenderers(page)
        ) ?? 0;
      }).toBe(0);
    }
  });

  test("переход между играми не создаёт ошибок React", async ({
    page,
  }) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    page.on("console", (message) => {
      const text = message.text();

      if (
        message.type() === "error" &&
        (
          text.includes("Maximum update depth") ||
          text.includes("Hydration failed") ||
          text.includes("Too many active WebGL contexts") ||
          text.includes("Invalid hook call") ||
          text.includes("THREE.WebGLProgram")
        )
      ) {
        errors.push(text);
      }
    });

    await page.goto("/");

    await waitForOnline(page);

    for (const [game] of GAMES) {
      await page.getByTestId(
        `game-${game}`,
      ).click();

      await expect(
        page.getByTestId(
          `game-page-${game}`,
        ),
      ).toBeVisible();

      await page.waitForTimeout(700);

      await page.getByRole(
        "link",
        {
          name: "Лобби",
          exact: true,
        },
      ).first().click();

      await waitForOnline(page);
    }

    expect(errors).toEqual([]);
  });

  for (const [game, slug] of GAMES) {
    test(`${game}: прямой URL и перезагрузка`, async ({
      page,
    }) => {
      await page.goto(
        `/games/${slug}`,
      );

      await waitForOnline(page);

      await expect(
        page.getByTestId(
          `game-page-${game}`,
        ),
      ).toBeVisible();

      await page.reload();

      await waitForOnline(page);

      await expect(
        page.getByTestId(
          `game-page-${game}`,
        ),
      ).toBeVisible();
    });
  }
});
