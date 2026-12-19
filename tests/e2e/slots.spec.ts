import {
  test,
  expect,
  type Page,
} from "@playwright/test";

async function openSlots(page: Page): Promise<void> {
  await page.goto("/games/slots");

  await expect(
    page.getByTestId("orbit-app"),
  ).toHaveAttribute(
    "data-connection",
    "ONLINE",
    {
      timeout: 20_000,
    },
  );

  await expect(
    page.getByTestId("slots-game"),
  ).toBeVisible();

  await expect(
    page.getByTestId("slots-spin"),
  ).toBeEnabled();
}

test.describe("Neon Fortune", () => {
  test("открывается по прямой ссылке", async ({ page }) => {
    await openSlots(page);

    await expect(
      page.getByTestId("game-page-SLOTS"),
    ).toBeVisible();
  });

  test("использует один Canvas или fallback", async ({
    page,
  }) => {
    await openSlots(page);

    const stage = page.getByTestId("slots-stage");

    await expect.poll(async () => {
      const canvases = await stage.locator(
        "canvas",
      ).count();

      const fallback = await stage.getByTestId(
        "slots-fallback",
      ).count();

      return canvases + fallback;
    }).toBe(1);
  });

  test("SPIN блокируется во время вращения", async ({
    page,
  }) => {
    await openSlots(page);

    const spin = page.getByTestId("slots-spin");

    await spin.click();

    await expect(spin).toBeDisabled();

    await expect(spin).toBeEnabled({
      timeout: 12_000,
    });
  });

  test("Paytable содержит десять линий", async ({
    page,
  }) => {
    await openSlots(page);

    await page.getByTestId("slots-paytable").click();

    await expect(
      page.locator(".slot-line-diagram"),
    ).toHaveCount(10);

    await expect(
      page.getByText("Cyber 777", { exact: true }),
    ).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(
      page.locator(".slot-line-diagram"),
    ).not.toBeVisible();
  });

  test("TURBO переключается", async ({ page }) => {
    await openSlots(page);

    const turbo = page.getByTestId("slots-turbo");

    const current = await turbo.getAttribute(
      "aria-pressed",
    );

    await turbo.click();

    await expect(turbo).toHaveAttribute(
      "aria-pressed",
      current === "true" ? "false" : "true",
    );
  });

  test("Auto Spin можно остановить", async ({ page }) => {
    await openSlots(page);

    await page.getByTestId("slots-auto-start").click();

    await expect(
      page.getByTestId("slots-auto-stop"),
    ).toBeVisible();

    await page.getByTestId("slots-auto-stop").click();

    await expect(
      page.getByTestId("slots-auto-start"),
    ).toBeVisible();
  });

  test("Space инициирует вращение", async ({ page }) => {
    await openSlots(page);

    await page.locator("body").click({
      position: { x: 2, y: 2 },
    });

    await page.keyboard.press("Space");

    await expect(
      page.getByTestId("slots-spin"),
    ).toBeDisabled();
  });

  test("после F5 игра остаётся доступной", async ({
    page,
  }) => {
    await openSlots(page);

    await page.getByTestId("slots-spin").click();

    await page.waitForTimeout(550);

    await page.reload();

    await expect(
      page.getByTestId("orbit-app"),
    ).toHaveAttribute(
      "data-connection",
      "ONLINE",
      {
        timeout: 20_000,
      },
    );

    await expect(
      page.getByTestId("slots-spin"),
    ).toBeEnabled({
      timeout: 14_000,
    });
  });

  test("после ухода со страницы старый Canvas удаляется", async ({
    page,
  }) => {
    await openSlots(page);

    await page.getByTestId("slots-spin").click();

    await page.getByTestId("profile-link").click();

    await expect(page).toHaveURL(/\/profile$/);

    await expect(
      page.getByTestId("slots-stage"),
    ).toHaveCount(0);

    await expect(
      page.getByTestId("orbit-app"),
    ).toHaveAttribute(
      "data-connection",
      "ONLINE",
    );
  });
});
