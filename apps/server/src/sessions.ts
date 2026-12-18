import {
  randomBytes
} from "node:crypto";

import {
  INITIAL_BALANCE,
  hashText
} from "@orbit/shared";

import {
  db
} from "./db";

export function secret(): string {
  return randomBytes(32)
    .toString("hex");
}

export async function createSession() {
  const token = secret();

  const tokenHash = hashText(token);

  const name =
    "Pilot-" +
    randomBytes(3)
      .toString("hex")
      .toUpperCase();

  const user = await db.user.create({
    data: {
      tokenHash,

      name,

      serverSeed: secret(),

      clientSeed: secret().slice(0, 24),

      balance: BigInt(INITIAL_BALANCE),

      ledger: {
        create: {
          kind: "INITIAL",

          delta: BigInt(INITIAL_BALANCE),

          balance: BigInt(INITIAL_BALANCE)
        }
      }
    },

    select: {
      id: true,
      name: true
    }
  });

  return {
    token,

    userId: user.id,

    name: user.name
  };
}

export async function authenticate(
  token: unknown
) {
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    return null;
  }

  return db.user.findFirst({
    where: {
      tokenHash: hashText(token),
      isBot: false
    },

    select: {
      id: true,
      name: true
    }
  });
}

export async function createOrGetBot(
  name: string
) {
  const tokenHash = hashText(
    `internal-bot:${name}`
  );

  return db.user.upsert({
    where: {
      tokenHash
    },

    update: {
      name,
      isBot: true
    },

    create: {
      name,

      tokenHash,

      isBot: true,

      serverSeed: secret(),

      clientSeed: secret().slice(0, 24),

      balance: BigInt(INITIAL_BALANCE),

      ledger: {
        create: {
          kind: "INITIAL",

          delta: BigInt(INITIAL_BALANCE),

          balance: BigInt(INITIAL_BALANCE)
        }
      }
    },

    select: {
      id: true,
      name: true
    }
  });
}
