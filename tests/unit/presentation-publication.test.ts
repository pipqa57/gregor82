import {
  describe,
  expect,
  it,
} from "vitest";

import type {
  BetView,
  LiveBet,
} from "@orbit/shared";

import type {
  PresentationJob,
} from "../../apps/web/lib/presentation/timeline";

function publishHistory(
  history: BetView[],
  jobs: PresentationJob[],
): BetView[] {
  const hiddenIds = new Set(
    jobs.map((job) => job.bet.id),
  );

  return history.filter(
    (bet) => !hiddenIds.has(bet.id),
  );
}

function publishFeed(
  feed: LiveBet[],
  jobs: PresentationJob[],
): LiveBet[] {
  const hiddenIds = new Set(
    jobs.map((job) => job.bet.id),
  );

  return feed.filter(
    (bet) => !hiddenIds.has(bet.id),
  );
}

const bet: BetView = {
  id: "bet-slots-1",

  roundId: "round-slots-1",

  game: "SLOTS",

  stake: 1000,

  payout: 25000,

  multiplier: 250000,

  slot: 0,

  status: "WON",

  createdAt: 1000,

  settledAt: 1100,

  result: null,
};

const job: PresentationJob = {
  id: bet.id,

  game: "SLOTS",

  bet,

  startsAt: 1100,

  endsAt: 4310,
};

const feed: LiveBet = {
  id: bet.id,

  userId: "user-1",

  name: "QA Player",

  isBot: false,

  game: "SLOTS",

  stake: bet.stake,

  payout: bet.payout,

  multiplier: bet.multiplier,

  time: 1100,
};

describe("Presentation publication invariants", () => {
  it("не публикует активную ставку", () => {
    expect(
      publishHistory([bet], [job]),
    ).toHaveLength(0);
  });

  it("не публикует активную ставку в Live Bets", () => {
    expect(
      publishFeed([feed], [job]),
    ).toHaveLength(0);
  });

  it("публикует после окончания визуальной презентации", () => {
    expect(
      publishHistory([bet], []),
    ).toEqual([bet]);

    expect(
      publishFeed([feed], []),
    ).toEqual([feed]);
  });

  it("не скрывает независимые ставки", () => {
    const other: BetView = {
      ...bet,

      id: "other-bet",

      roundId: "other-round",
    };

    expect(
      publishHistory(
        [bet, other],
        [job],
      ),
    ).toEqual([other]);
  });
});
