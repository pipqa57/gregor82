import {
  test as base,
  expect,
  type Page,
} from "@playwright/test";

import type { Game } from "@orbit/shared";

interface OrbitFixtures {
  orbit: Page;

  browserErrors: string[];
}

export const test = base.extend<OrbitFixtures>({
  browserErrors: async ({ page }, use) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    page.on("console", (message) => {
      const text = message.text();

      if (
        message.type() === "error" &&
        !text.includes("WebGL context lost")
      ) {
        errors.push(text);
      }

      if (
        text.includes("Hydration failed") ||
        text.includes("Maximum update depth")
      ) {
        errors.push(text);
      }
    });

    await use(errors);
  },

  orbit: async (
    { page, browserErrors },
    use,
  ) => {
    await page.goto("/");

    await expect(
      page.getByTestId("orbit-app"),
    ).toHaveAttribute(
      "data-connection",
      "ONLINE",
    );

    await use(page);

    expect(browserErrors).toEqual([]);
  },
});

export async function openGame(
  page: Page,
  game: Game,
) {
  const lobby = page.getByTestId(
    `game-${game}`,
  );

  const dock = page.getByTestId(
    `dock-${game}`,
  );

  if (await lobby.isVisible()) {
    await lobby.click();
  } else {
    await dock.click();
  }
}

export async function publishedCount(
  page: Page,
  game: Game,
) {
  return page
    .getByTestId(`history-${game}`)
    .locator('[data-testid^="history-bet-"]')
    .count();
}

export { expect };
