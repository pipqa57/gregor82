import {
  crashMultiplier,
  type CrashState,
} from "@orbit/shared";

class ServerClock {
  private offset = 0;
  private initialized = false;

  private samples: Array<{
    offset: number;
    rtt: number;
  }> = [];

  private localTime(): number {
    return performance.timeOrigin + performance.now();
  }

  public initialize(serverTime: number): void {
    if (this.initialized) {
      return;
    }

    this.offset = serverTime - this.localTime();
    this.initialized = true;
  }

  public sentAt(): number {
    return this.localTime();
  }

  public sample(
    sentAt: number,
    serverTime: number,
  ): void {
    const receivedAt = this.localTime();

    const rtt = receivedAt - sentAt;

    if (rtt < 0 || rtt > 2500) {
      return;
    }

    const midpoint = sentAt + rtt / 2;

    this.samples.push({
      offset: serverTime - midpoint,
      rtt,
    });

    if (this.samples.length > 12) {
      this.samples.shift();
    }

    const best = [...this.samples]
      .sort((a, b) => a.rtt - b.rtt)
      .slice(0, 4);

    const average =
      best.reduce((sum, entry) => {
        return sum + entry.offset;
      }, 0) / best.length;

    if (
      !this.initialized ||
      Math.abs(average - this.offset) > 500
    ) {
      this.offset = average;
    } else {
      this.offset += (average - this.offset) * 0.35;
    }

    this.initialized = true;
  }

  public now(): number {
    return this.localTime() + this.offset;
  }

  public reset(): void {
    this.samples = [];
    this.initialized = false;
  }
}

export const serverClock = new ServerClock();

export function visualCrashElapsed(
  crash: CrashState,
  now = serverClock.now(),
): number {
  if (crash.phase === "WAITING") {
    return 0;
  }

  if (crash.phase === "CRASHED") {
    return crash.elapsedMs;
  }

  // Не продолжаем бесконечный полёт при потере сети.
  const cappedTime = Math.min(
    now,
    crash.serverTime + 180,
  );

  return Math.max(
    0,
    cappedTime - crash.startsAt,
  );
}

export function visualCrashX100(
  crash: CrashState,
  now = serverClock.now(),
): number {
  if (crash.phase !== "FLYING") {
    return crash.multiplierX100;
  }

  return Math.max(
    crash.multiplierX100,
    crashMultiplier(
      visualCrashElapsed(crash, now),
    ),
  );
}
