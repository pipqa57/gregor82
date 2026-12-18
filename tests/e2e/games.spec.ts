import {
  test,
  expect,
  openGame,
  publishedCount,
} from "./fixtures";

test("Dice: бросок и задержанная публикация", async ({
  orbit,
}) => {
  await openGame(orbit, "DICE");

  const button = orbit.getByTestId("dice-roll");

  await expect(button).toBeEnabled();

  const before = await publishedCount(
    orbit,
    "DICE",
  );

  await button.click();

  await expect(button).toBeDisabled();

  await orbit.waitForTimeout(350);

  expect(
    await publishedCount(orbit, "DICE"),
  ).toBe(before);

  await expect.poll(
    () => publishedCount(orbit, "DICE"),
    { timeout: 9000 },
  ).toBeGreaterThan(before);

  await expect(button).toBeEnabled();
});

test("Wheel: управление блокируется до остановки", async ({
  orbit,
}) => {
  await openGame(orbit, "WHEEL");

  const spin = orbit.getByTestId("wheel-spin");

  await expect(spin).toBeEnabled();

  const before = await publishedCount(
    orbit,
    "WHEEL",
  );

  await spin.click();

  await expect(spin).toBeDisabled();

  await orbit.waitForTimeout(1200);

  expect(
    await publishedCount(orbit, "WHEEL"),
  ).toBe(before);

  await expect.poll(
    () => publishedCount(orbit, "WHEEL"),
    { timeout: 14000 },
  ).toBeGreaterThan(before);
});

test("Plinko: две партии без ожидания приземления", async ({
  orbit,
}) => {
  await openGame(orbit, "PLINKO");

  const drop = orbit.getByTestId("plinko-drop");

  const before = await publishedCount(
    orbit,
    "PLINKO",
  );

  await drop.click();

  await expect(drop).toBeEnabled();

  await drop.click();

  await expect.poll(
    () => publishedCount(orbit, "PLINKO"),
    { timeout: 14000 },
  ).toBeGreaterThanOrEqual(before + 2);
});

test("Mines: старт и возврат неоткрытой ставки", async ({
  orbit,
}) => {
  await openGame(orbit, "MINES");

  const start = orbit.getByTestId("mines-start");

  await expect(start).toBeEnabled();

  const before = await publishedCount(
    orbit,
    "MINES",
  );

  await start.click();

  const collect = orbit.getByTestId(
    "mines-collect",
  );

  await expect(collect).toBeEnabled();

  await collect.click();

  await expect.poll(
    () => publishedCount(orbit, "MINES"),
    { timeout: 8000 },
  ).toBeGreaterThan(before);

  await expect(start).toBeEnabled();
});

test("Roulette: установка числа и вращение", async ({
  orbit,
}) => {
  await openGame(orbit, "ROULETTE");

  const number = orbit.getByTestId(
    "roulette-number-17",
  );

  const spin = orbit.getByTestId(
    "roulette-spin",
  );

  await number.click();

  await expect(spin).toBeEnabled();

  const before = await publishedCount(
    orbit,
    "ROULETTE",
  );

  await spin.click();

  await expect(spin).toBeDisabled();

  await orbit.waitForTimeout(1000);

  expect(
    await publishedCount(orbit, "ROULETTE"),
  ).toBe(before);

  await expect.poll(
    () => publishedCount(orbit, "ROULETTE"),
    { timeout: 16000 },
  ).toBeGreaterThan(before);
});

test("Crash: доступность двух независимых панелей", async ({
  orbit,
}) => {
  await openGame(orbit, "CRASH");

  const first = orbit.getByTestId(
    "crash-bet-0",
  );

  const second = orbit.getByTestId(
    "crash-bet-1",
  );

  await expect(first).toBeVisible();

  await expect(second).toBeVisible();

  await expect(first).toBeEnabled({
    timeout: 50000,
  });

  await first.click();

  await expect(first).toBeDisabled();

  await expect(second).toBeVisible();
});
