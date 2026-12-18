import type {
  CrashState,
  FairProof,
  PlayerState,
} from "@orbit/shared";

interface StoredCommitment {
  hash: string;
  observedAt: number;
}

const PREFIX = "orbit:v3:commitment:";

function save(
  key: string,
  hash: string,
): void {
  try {
    const storageKey = PREFIX + key;

    if (localStorage.getItem(storageKey)) {
      return;
    }

    const value: StoredCommitment = {
      hash,
      observedAt: Date.now(),
    };

    localStorage.setItem(
      storageKey,
      JSON.stringify(value),
    );
  } catch {
    // Проверка без предварительного хеша остаётся доступной.
  }
}

function read(
  key: string,
): StoredCommitment | undefined {
  try {
    const raw = localStorage.getItem(
      PREFIX + key,
    );

    if (!raw) {
      return undefined;
    }

    const value =
      JSON.parse(raw) as StoredCommitment;

    if (
      typeof value.hash !== "string" ||
      !/^[a-f0-9]{64}$/i.test(value.hash)
    ) {
      return undefined;
    }

    return value;
  } catch {
    return undefined;
  }
}

export function rememberPlayerSeed(
  player: PlayerState,
): void {
  save(
    `user:${player.id}:${player.seed.version}:${player.seed.nonce}`,
    player.seed.commitment,
  );
}

export function rememberCrashSeed(
  crash: CrashState,
): void {
  if (crash.phase !== "WAITING") {
    return;
  }

  save(
    `crash:${crash.roundId}`,
    crash.seed.commitment,
  );
}

export function previousCommitment(
  proof: FairProof,
  userId: string,
): StoredCommitment | undefined {
  if (proof.game === "CRASH") {
    return read(`crash:${proof.roundId}`);
  }

  return read(
    `user:${userId}:${proof.version}:${proof.nonce}`,
  );
}
