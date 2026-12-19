import {
  test,
  expect,
} from "@playwright/test";

test.describe("Persistent Platform Shell", () => {
  test("переходы не создают новое Socket.IO-соединение", async ({
    page,
  }) => {
    const sockets = new Set<string>();

    let connections = 0;

    page.on("websocket", (socket) => {
      const url = socket.url();

      if (!url.includes("/socket.io/")) {
        return;
      }

      connections++;

      sockets.add(url);
    });

    await page.goto("/");

    await expect(
      page.getByTestId("orbit-app"),
    ).toHaveAttribute(
      "data-connection",
      "ONLINE",
    );

    await expect.poll(
      () => connections,
    ).toBeGreaterThan(0);

    const baseline = connections;

    await page.getByTestId("game-DICE").click();

    await expect(page).toHaveURL(
      /\/games\/dice$/,
    );

    await page.getByTestId("profile-link").click();

    await expect(page).toHaveURL(
      /\/profile$/,
    );

    await page.getByRole("link", {
      name: "NEON ORBIT — Лобби",
    }).click();

    await expect(page).toHaveURL(/\/$/);

    await page.getByTestId("game-ROULETTE").click();

    await expect(page).toHaveURL(
      /\/games\/roulette$/,
    );

    await expect(
      page.getByTestId("orbit-app"),
    ).toHaveAttribute(
      "data-connection",
      "ONLINE",
    );

    expect(connections).toBe(baseline);
  });

  test("переход на профиль размонтирует игровую сцену", async ({
    page,
  }) => {
    await page.goto("/games/dice");

    await expect(
      page.getByTestId("game-page-DICE"),
    ).toBeVisible();

    await expect(
      page.locator(".orbit-stage canvas"),
    ).toHaveCount(1);

    await page.getByTestId("profile-link").click();

    await expect(page).toHaveURL(
      /\/profile$/,
    );

    await expect(
      page.locator(".orbit-stage canvas"),
    ).toHaveCount(0);
  });

  test("прямые ссылки на игры работают после F5", async ({
    page,
  }) => {
    const games = [
      ["crash", "CRASH"],

      ["roulette", "ROULETTE"],

      ["plinko", "PLINKO"],

      ["mines", "MINES"],

      ["wheel", "WHEEL"],

      ["dice", "DICE"],
    ] as const;

    for (const [slug, game] of games) {
      await page.goto(`/games/${slug}`);

      await expect(
        page.getByTestId(`game-page-${game}`),
      ).toBeVisible();

      await page.reload();

      await expect(
        page.getByTestId(`game-page-${game}`),
      ).toBeVisible();
    }
  });

  test("лобби не создаёт игрового Canvas", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByTestId("game-CRASH"),
    ).toBeVisible();

    await expect(
      page.locator(".orbit-stage canvas"),
    ).toHaveCount(0);
  });

  test("профиль сохраняет имя и аватар", async ({
    page,
  }) => {
    await page.goto("/profile");

    await expect(
      page.getByTestId("orbit-app"),
    ).toHaveAttribute(
      "data-connection",
      "ONLINE",
    );

    const name =
      `Nova_${Date.now().toString().slice(-8)}`;

    await expect(
      page.getByTestId("profile-save"),
    ).toBeEnabled();

    await page.getByTestId("profile-name").fill(
      name,
    );

    await page.getByRole("button", {
      name: "Аватар PRISM",
    }).click();

    const response = page.waitForResponse(
      (item) =>
        item.url().includes(
          "/api/platform/profile",
        ) &&
        item.request().method() === "PATCH",
    );

    await page.getByTestId("profile-save").click();

    expect((await response).ok()).toBe(true);

    await page.reload();

    await expect(
      page.getByTestId("profile-name"),
    ).toHaveValue(name);

    await expect(
      page.getByRole("button", {
        name: "Аватар PRISM",
      }),
    ).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("калькулятор честности работает локально", async ({
    page,
  }) => {
    await page.goto("/fairness");

    await page.getByTestId(
      "fair-server-seed",
    ).fill("ab".repeat(32));

    await expect(
      page.getByTestId(
        "fair-calculated-result",
      ),
    ).toContainText("DICE");
  });
});
