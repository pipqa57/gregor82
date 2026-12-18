import {
  test,
  expect,
  openGame,
  publishedCount,
} from "./fixtures";

test("Mines сохраняет активную карту после F5", async ({
  orbit,
}) => {
  await openGame(orbit, "MINES");

  await orbit.getByTestId("mines-start").click();

  await expect(
    orbit.getByTestId("mines-collect"),
  ).toBeEnabled();

  await orbit.reload();

  await expect(
    orbit.getByTestId("orbit-app"),
  ).toHaveAttribute(
    "data-connection",
    "ONLINE",
  );

  if (
    !await orbit
      .getByTestId("mines-collect")
      .isVisible()
  ) {
    await openGame(orbit, "MINES");
  }

  await expect(
    orbit.getByTestId("mines-collect"),
  ).toBeEnabled();

  await orbit.getByTestId("mines-collect").click();

  await expect(
    orbit.getByTestId("mines-start"),
  ).toBeEnabled();
});

test("Восстановление после потери сети", async ({
  orbit,
  context,
}) => {
  await openGame(orbit, "DICE");

  const button = orbit.getByTestId("dice-roll");

  await expect(button).toBeEnabled();

  await context.setOffline(true);

  await expect(
    orbit.getByTestId("orbit-app"),
  ).not.toHaveAttribute(
    "data-connection",
    "ONLINE",
    {
      timeout: 50000,
    },
  );

  await expect(button).toBeDisabled();

  await context.setOffline(false);

  await expect(
    orbit.getByTestId("orbit-app"),
  ).toHaveAttribute(
    "data-connection",
    "ONLINE",
    {
      timeout: 20000,
    },
  );

  await expect(button).toBeEnabled();
});

test("Plinko не теряет завершённую ставку после F5", async ({
  orbit,
}) => {
  await openGame(orbit, "PLINKO");

  const before = await publishedCount(
    orbit,
    "PLINKO",
  );

  const drop = orbit.getByTestId("plinko-drop");

  await drop.click();

  await expect(drop).toBeEnabled();

  await orbit.reload();

  await expect(
    orbit.getByTestId("orbit-app"),
  ).toHaveAttribute(
    "data-connection",
    "ONLINE",
  );

  if (
    !await orbit
      .getByTestId("plinko-drop")
      .isVisible()
  ) {
    await openGame(orbit, "PLINKO");
  }

  await expect.poll(
    () => publishedCount(orbit, "PLINKO"),
    { timeout: 12000 },
  ).toBeGreaterThan(before);
});
