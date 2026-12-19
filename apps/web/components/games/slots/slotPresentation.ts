import type {
  BetView,
  SlotsResult,
} from "@orbit/shared";

import {
  createSlotMotionPlan,
  INITIAL_SLOT_STOPS,
} from "./slotMotion";

const TURBO_KEY = "orbit:slots:turbo";

const PLAYBACK_KEY = "orbit:slots:playback";

interface PlaybackRecord {
  betId: string;
  turbo: boolean;
  createdAt: number;
}

export function getSlotTurbo(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(TURBO_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSlotTurbo(value: boolean): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      TURBO_KEY,
      value ? "1" : "0",
    );
  } catch {
    // Пользователь запретил доступ к localStorage.
  }
}

const playbackCache = new Map<string, boolean>();

export function slotPlaybackTurbo(
  betId: string,
): boolean {
  const cached = playbackCache.get(betId);

  if (cached !== undefined) {
    return cached;
  }

  if (typeof window === "undefined") {
    return false;
  }

  try {
    const raw = window.sessionStorage.getItem(
      PLAYBACK_KEY,
    );

    const records: PlaybackRecord[] = raw
      ? JSON.parse(raw)
      : [];

    const existing = records.find(
      (item) => item.betId === betId,
    );

    if (existing) {
      playbackCache.set(betId, existing.turbo);

      return existing.turbo;
    }

    const turbo = getSlotTurbo();

    const next: PlaybackRecord[] = [
      {
        betId,
        turbo,
        createdAt: Date.now(),
      },
      ...records,
    ].slice(0, 40);

    window.sessionStorage.setItem(
      PLAYBACK_KEY,
      JSON.stringify(next),
    );

    rememberPlayback(betId, turbo);

    return turbo;
  } catch {
    const turbo = getSlotTurbo();

    rememberPlayback(betId, turbo);

    return turbo;
  }
}

function rememberPlayback(
  betId: string,
  turbo: boolean,
): void {
  playbackCache.set(betId, turbo);

  if (playbackCache.size > 64) {
    const oldest = playbackCache.keys().next().value;

    if (oldest !== undefined) {
      playbackCache.delete(oldest);
    }
  }
}

export function slotPresentationDuration(
  bet: BetView,
): number {
  if (bet.result?.game !== "SLOTS") {
    return 0;
  }

  const result: SlotsResult = bet.result;

  return createSlotMotionPlan(
    result,
    INITIAL_SLOT_STOPS,
    slotPlaybackTurbo(bet.id),
  ).duration;
}
