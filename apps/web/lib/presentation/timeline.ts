import {
  slotPresentationDuration,
} from "@/components/games/slots/slotPresentation";

import type {
  BetView,
  Game,
  LiveBet,
} from "@orbit/shared";

export const PRESENTATION = {
  ROULETTE: {
    duration: 8300,
    dropAt: 5400,
    pocketAt: 7400,
  },

  PLINKO: {
    rowDuration: 155,
    stagger: 115,
    release: 220,
    landing: 420,
  },

  MINES: {
    safe: 520,
    collect: 950,
    explosion: 2250,
  },

  WHEEL: {
    duration: 6800,
  },

  SLOTS: {
    firstStop: 1900,
    stagger: 250,
    rebound: 170,
    suspenseExtra: 900,
    settle: 140,
  },

  DICE: {
    duration: 2650,
  },

  CRASH: {
    cashout: 0,
    explosion: 0,
  },
} as const;

export interface PresentationJob {
  id: string;

  game: Game;

  bet: BetView;

  startsAt: number;
  endsAt: number;
}

export interface BallWindow {
  index: number;

  startsAt: number;
  impactsAt: number;
  endsAt: number;
}

export function ballWindow(
  startsAt: number,
  rows: number,
  index: number,
): BallWindow {
  const p = PRESENTATION.PLINKO;

  const releaseAt =
    startsAt +
    index * p.stagger;

  const impactsAt =
    releaseAt +
    p.release +
    rows * p.rowDuration;

  return {
    index,
    startsAt: releaseAt,
    impactsAt,
    endsAt: impactsAt + p.landing,
  };
}

export function presentationDuration(
  bet: BetView,
): number {
  const result = bet.result;

  switch (bet.game) {
    case "CRASH":
      return 0;

    case "ROULETTE":
      return PRESENTATION.ROULETTE.duration;

    case "WHEEL":
      return PRESENTATION.WHEEL.duration;

    case "SLOTS":
      return slotPresentationDuration(bet);

    case "DICE":
      return PRESENTATION.DICE.duration;

    case "MINES":
      return result?.game === "MINES" &&
        result.explodedCell !== null
        ? PRESENTATION.MINES.explosion
        : PRESENTATION.MINES.collect;

    case "PLINKO": {
      if (result?.game !== "PLINKO") {
        return 0;
      }

      const lastIndex = Math.max(
        0,
        result.balls.length - 1,
      );

      return ballWindow(
        0,
        result.rows,
        lastIndex,
      ).endsAt;
    }
  }
}

export function createPresentation(
  bet: BetView,
  startsAt: number,
): PresentationJob {
  return {
    id: bet.id,
    game: bet.game,
    bet,
    startsAt,

    endsAt:
      startsAt +
      presentationDuration(bet),
  };
}

export function jobProgress(
  job: PresentationJob,
  now: number,
): number {
  const duration =
    job.endsAt - job.startsAt;

  if (duration <= 0) {
    return 1;
  }

  return Math.max(
    0,
    Math.min(
      1,
      (now - job.startsAt) / duration,
    ),
  );
}

export function visibleHistory(
  history: BetView[],
  jobs: PresentationJob[],
): BetView[] {
  const hidden = new Set(
    jobs.map((job) => job.bet.id),
  );

  return history.filter(
    (bet) => !hidden.has(bet.id),
  );
}

export function visibleFeed(
  feed: LiveBet[],
  jobs: PresentationJob[],
  userId: string,
): LiveBet[] {
  const hidden = new Set(
    jobs.map((job) => job.bet.id),
  );

  return feed.filter((entry) => {
    if (entry.userId !== userId) {
      return true;
    }

    if (hidden.has(entry.id)) {
      return false;
    }

    // Защита, если ID элемента ленты отличается от ID ставки.
    return !jobs.some((job) => {
      const settledAt =
        job.bet.settledAt ?? job.startsAt;

      return (
        job.game === entry.game &&
        job.bet.stake === entry.stake &&
        Math.abs(entry.time - settledAt) < 1500
      );
    });
  });
}

export function presentationStorageKey(
  userId: string,
): string {
  return `orbit:v3:presentations:${userId}`;
}

export function persistPresentations(
  userId: string,
  jobs: PresentationJob[],
): void {
  try {
    const persisted = jobs.map((job) => ({
      id: job.id,
      startsAt: job.startsAt,
      endsAt: job.endsAt,
      bet: job.bet,
    }));

    localStorage.setItem(
      presentationStorageKey(userId),
      JSON.stringify(persisted),
    );
  } catch {
    // Ограничения браузерного хранилища не ломают текущую сессию.
  }
}

export function restorePresentations(
  userId: string,
  history: BetView[],
  now: number,
): PresentationJob[] {
  const jobs = new Map<
    string,
    PresentationJob
  >();

  try {
    const raw = localStorage.getItem(
      presentationStorageKey(userId),
    );

    if (raw) {
      const records = JSON.parse(raw) as Array<{
        id: string;
        startsAt: number;
        endsAt: number;
        bet: BetView;
      }>;

      if (Array.isArray(records)) {
        for (const record of records) {
          if (
            !record ||
            !Number.isFinite(record.startsAt) ||
            record.startsAt > now + 5000 ||
            record.startsAt < now - 30000
          ) {
            continue;
          }

          const bet =
            history.find(
              (entry) => entry.id === record.id,
            ) ?? record.bet;

          if (
            !bet ||
            bet.id !== record.id ||
            !bet.settledAt
          ) {
            continue;
          }

          const job = createPresentation(
            bet,
            record.startsAt,
          );

          if (job.endsAt > now) {
            jobs.set(job.id, job);
          }
        }
      }
    }
  } catch {
    // Восстановление продолжается по серверной истории.
  }

  for (const bet of history) {
    if (!bet.settledAt || jobs.has(bet.id)) {
      continue;
    }

    const job = createPresentation(
      bet,
      bet.settledAt,
    );

    if (job.endsAt > now) {
      jobs.set(job.id, job);
    }
  }

  return [...jobs.values()];
}
