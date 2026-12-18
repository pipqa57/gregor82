import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";

import type {
  PresentationJob,
} from "../../apps/web/lib/presentation/timeline";

import {
  ballWindow,
} from "../../apps/web/lib/presentation/timeline";

import {
  registerVisualGate,
  acknowledgeVisualGate,
  releaseVisualGate,
  canPublishPresentation,
  resetVisualGates,
  visualGateCount,
} from "../../apps/web/lib/presentation/visualGate";

function makeJob(id: string): PresentationJob {
  return {
    id,

    game: "DICE",

    startsAt: 1000,

    endsAt: 3650,

    bet: {
      id,

      roundId: `round-${id}`,

      game: "DICE",

      slot: 0,

      stake: 1000,

      payout: 2000,

      multiplier: 20000,

      status: "WON",

      createdAt: 1000,

      settledAt: 1000,

      result: null,
    },
  };
}

afterEach(() => {
  resetVisualGates();
});

describe("Presentation timeline", () => {
  it("не раскрывает результат раньше окончания", () => {
    const job = makeJob("a");

    registerVisualGate(job);

    acknowledgeVisualGate(job.id);

    expect(
      canPublishPresentation(job, 3000),
    ).toBe(false);

    expect(
      canPublishPresentation(job, 3650),
    ).toBe(true);
  });

  it("ждёт последний кадр активного Canvas", () => {
    const job = makeJob("a");

    registerVisualGate(job);

    expect(
      canPublishPresentation(job, 3650),
    ).toBe(false);

    acknowledgeVisualGate(job.id);

    expect(
      canPublishPresentation(job, 3682),
    ).toBe(true);
  });

  it("не зависает при сбое визуализации", () => {
    const job = makeJob("a");

    registerVisualGate(job);

    expect(
      canPublishPresentation(job, 4549),
    ).toBe(false);

    expect(
      canPublishPresentation(job, 4550),
    ).toBe(true);
  });

  it("независимые презентации не освобождают друг друга", () => {
    const a = makeJob("a");
    const b = makeJob("b");

    registerVisualGate(a);
    registerVisualGate(b);

    acknowledgeVisualGate(a.id);

    expect(
      canPublishPresentation(a, 3650),
    ).toBe(true);

    expect(
      canPublishPresentation(b, 3650),
    ).toBe(false);

    expect(visualGateCount()).toBe(1);
  });

  it("при выходе со сцены продолжает таймлайн", () => {
    const job = makeJob("a");

    registerVisualGate(job);

    releaseVisualGate(job.id);

    expect(
      canPublishPresentation(job, 2000),
    ).toBe(false);

    expect(
      canPublishPresentation(job, 3650),
    ).toBe(true);
  });

  it("Plinko использует независимые окна шаров", () => {
    const first = ballWindow(1000, 16, 0);

    const last = ballWindow(1000, 16, 31);

    expect(
      last.startsAt - first.startsAt,
    ).toBe(31 * 115);

    expect(last.impactsAt).toBeGreaterThan(
      first.impactsAt,
    );

    expect(last.endsAt).toBeGreaterThan(
      first.endsAt,
    );
  });
});
