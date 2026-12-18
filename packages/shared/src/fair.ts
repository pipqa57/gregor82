import { sha256 } from "@noble/hashes/sha256";

import { hmac } from "@noble/hashes/hmac";

import {
  bytesToHex,
  hexToBytes,
  utf8ToBytes
} from "@noble/hashes/utils";

import {
  FAIR_VERSION,
  type Game
} from "./constants";

import type {
  SeedInput
} from "./contracts";

export function hashText(
  text: string
): string {
  return bytesToHex(
    sha256(
      utf8ToBytes(text)
    )
  );
}

export function commitment(
  serverSeed: string
): string {
  if (!/^[a-f0-9]{64}$/i.test(serverSeed)) {
    throw new Error("INVALID_SERVER_SEED");
  }

  return bytesToHex(
    sha256(
      hexToBytes(serverSeed)
    )
  );
}

export function fairBlock(
  seed: SeedInput,
  game: Game,
  counter: number
): Uint8Array {
  if (
    !Number.isSafeInteger(seed.nonce) ||
    seed.nonce < 0 ||
    !Number.isSafeInteger(counter) ||
    counter < 0
  ) {
    throw new Error("INVALID_SEED_PARAMETERS");
  }

  const message = JSON.stringify([
    FAIR_VERSION,
    game,
    seed.clientSeed,
    seed.nonce,
    counter
  ]);

  return hmac(
    sha256,
    hexToBytes(seed.serverSeed),
    utf8ToBytes(message)
  );
}

export class FairRandom {
  private counter = 0;

  private bytes: Uint8Array = new Uint8Array(0);

  private cursor = 0;

  constructor(
    private readonly seed: SeedInput,
    private readonly game: Game
  ) {}

  private nextByte(): number {
    if (this.cursor >= this.bytes.length) {
      this.bytes = fairBlock(
        this.seed,
        this.game,
        this.counter++
      );

      this.cursor = 0;
    }

    return this.bytes[this.cursor++];
  }

  uint32(): number {
    return (
      (
        this.nextByte() * 0x1000000
      ) +
      (
        this.nextByte() << 16
      ) +
      (
        this.nextByte() << 8
      ) +
      this.nextByte()
    ) >>> 0;
  }

  uint52(): bigint {
    const high =
      BigInt(this.uint32() & 0xfffff);

    const low =
      BigInt(this.uint32());

    return (high << 32n) | low;
  }

  integer(size: number): number {
    if (
      !Number.isSafeInteger(size) ||
      size < 1 ||
      size > 2 ** 32
    ) {
      throw new Error("INVALID_RANGE");
    }

    const limit =
      Math.floor(2 ** 32 / size) * size;

    while (true) {
      const value = this.uint32();

      if (value < limit) {
        return value % size;
      }
    }
  }

  bit(): 0 | 1 {
    return this.integer(2) as 0 | 1;
  }

  shuffle<T>(
    input: readonly T[]
  ): T[] {
    const list = [...input];

    for (let i = list.length - 1; i > 0; i--) {
      const index = this.integer(i + 1);

      [list[i], list[index]] = [
        list[index],
        list[i]
      ];
    }

    return list;
  }
}
