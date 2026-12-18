import {
  test,
  expect,
  type Page
} from "@playwright/test";

async function openCasino(page: Page) {
  await page.goto("/");

  await expect(
    page.getByTestId("faucet")
  ).toBeEnabled();

  await expect(
    page.getByTestId("balance")
  ).toContainText("DEMO");
}

test.describe("NEON ORBIT", () => {
  test("старт приложения", async ({ page }) => {
    await openCasino(page);

    await expect(
      page.getByTestId("nav-CRASH")
    ).toBeVisible();

    await expect(
      page.getByTestId("nav-DICE")
    ).toBeVisible();

    await expect(
      page.getByTestId("nav-MINES")
    ).toBeVisible();

    await expect(
      page.getByTestId("nav-ROULETTE")
    ).toBeVisible();
  });

  test("демо-кран и cooldown", async ({ page }) => {
    await openCasino(page);

    const balance = page.getByTestId("balance");

    await expect(balance).toContainText(
      /10\s?000/
    );

    await page.getByTestId("faucet").click();

    await expect(balance).toContainText(
      /11\s?000/
    );

    await page.getByTestId("faucet").click();

    await expect(
      page.getByRole("alert")
    ).toContainText("60 секунд");
  });

  test("Dice скрывает результат до окончания анимации",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-DICE").click();

      await page.getByTestId("stake-input").fill("10");

      await page.getByTestId("dice-roll").click();

      await expect(
        page.getByTestId("animation-active")
      ).toBeVisible();

      await expect(
        page.getByTestId("game-result")
      ).toHaveCount(0);

      await expect(
        page.getByTestId("dice-roll")
      ).toBeDisabled();

      await expect(
        page.getByTestId("animation-active")
      ).toHaveCount(0);

      await expect(
        page.getByTestId("game-result")
      ).toBeVisible();

      await expect(
        page.getByTestId("dice-roll")
      ).toBeEnabled();
    }
  );

  test("отрицательная ставка отклоняется",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-DICE").click();

      await page.getByTestId("stake-input").fill("-10");

      await page.getByTestId("dice-roll").click();

      await expect(
        page.getByRole("alert")
      ).toBeVisible();

      await expect(
        page.getByTestId("animation-active")
      ).toHaveCount(0);
    }
  );

  test("рулетка принимает множество позиций",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-ROULETTE").click();

      await page.getByTestId("chip-1000").click();

      await page
        .getByTestId("zone-straight:17")
        .click();

      await page
        .getByTestId("zone-red:")
        .click();

      await page
        .getByTestId("zone-dozen:1")
        .click();

      await expect(
        page.getByTestId("roulette-total")
      ).toContainText("30");

      await page.getByTestId("roulette-spin").click();

      await expect(
        page.getByTestId("animation-active")
      ).toBeVisible();

      await expect(
        page.getByTestId("roulette-spin")
      ).toBeDisabled();

      await expect(
        page.getByTestId("game-result")
      ).toBeVisible();

      await expect(
        page.getByTestId("roulette-spin")
      ).toBeEnabled();
    }
  );

  test("отмена фишек рулетки", async ({ page }) => {
    await openCasino(page);

    await page.getByTestId("nav-ROULETTE").click();

    await page
      .getByTestId("zone-red:")
      .click();

    await page
      .getByTestId("zone-black:")
      .click();

    await expect(
      page.getByTestId("roulette-total")
    ).toContainText("20");

    await page
      .getByRole("button", { name: "Отменить" })
      .click();

    await expect(
      page.getByTestId("roulette-total")
    ).toContainText("10");

    await page
      .getByRole("button", { name: "Очистить" })
      .click();

    await expect(
      page.getByTestId("roulette-spin")
    ).toBeDisabled();
  });

  test("Mines восстанавливается после перезагрузки",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-MINES").click();

      await page.getByTestId("mines-start").click();

      await expect(
        page.getByTestId("mines-collect")
      ).toBeVisible();

      await page.reload();

      await expect(
        page.getByTestId("faucet")
      ).toBeEnabled();

      await page.getByTestId("nav-MINES").click();

      await expect(
        page.getByTestId("mines-collect")
      ).toBeVisible();

      await expect(
        page.getByTestId("mines-start")
      ).toHaveCount(0);
    }
  );

  test("работает без WebGL", async ({ page }) => {
    await page.addInitScript(() => {
      const original =
        HTMLCanvasElement.prototype.getContext;

      Object.defineProperty(
        HTMLCanvasElement.prototype,
        "getContext",
        {
          configurable: true,

          value: function (
            this: HTMLCanvasElement,
            type: string,
            ...args: unknown[]
          ) {
            if (type === "webgl2" || type === "webgl") {
              return null;
            }

            return Reflect.apply(
              original,
              this,
              [type, ...args]
            );
          }
        }
      );
    });

    await openCasino(page);

    await page.getByTestId("nav-MINES").click();

    await expect(
      page.getByText("Режим без WebGL")
    ).toBeVisible();

    await page.getByTestId("mines-start").click();

    const cells = page.locator(
      ".fallback-grid button"
    );

    await expect(cells).toHaveCount(25);

    await expect(cells.first()).toBeEnabled();

    await cells.first().click();
  });

  test("восстанавливает соединение",
    async ({ page, context }) => {
      await openCasino(page);

      await context.setOffline(true);

      await expect(
        page.getByTestId("offline")
      ).toBeVisible({
        timeout: 30000
      });

      await context.setOffline(false);

      await expect(
        page.getByTestId("offline")
      ).toHaveCount(0, {
        timeout: 30000
      });

      await expect(
        page.getByTestId("faucet")
      ).toBeEnabled();
    }
  );

  test("чат синхронизируется между игроками",
    async ({ browser }) => {
      const first = await browser.newContext();
      const second = await browser.newContext();

      const a = await first.newPage();
      const b = await second.newPage();

      try {
        await openCasino(a);
        await openCasino(b);

        const message = `NEON-${Date.now()}`;

        await a.getByPlaceholder(
          "Сообщение..."
        ).fill(message);

        await a.getByPlaceholder(
          "Сообщение..."
        ).press("Enter");

        await expect(
          b.getByText(message)
        ).toBeVisible();
      } finally {
        await first.close();
        await second.close();
      }
    }
  );

  test("интерфейс не выходит за пределы viewport",
    async ({ page }) => {
      await openCasino(page);

      await page.getByTestId("nav-ROULETTE").click();

      const size = await page.evaluate(() => ({
        documentWidth:
          document.documentElement.scrollWidth,

        viewportWidth:
          window.innerWidth
      }));

      expect(size.documentWidth)
        .toBeLessThanOrEqual(size.viewportWidth + 1);
    }
  );
});
