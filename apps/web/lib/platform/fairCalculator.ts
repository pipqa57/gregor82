import {
  commitment,
  playSlots,
  validSlotStake,
  fairBlock,

  crashPoint,

  playRoulette,
  playPlinko,
  generateMinefield,
  playWheel,
  playDice,

  type Game,
  type Risk,
  type PlinkoRows,
  type WheelSize,
} from "@orbit/shared";

export interface FairCalculatorInput {
  serverSeed: string;

  clientSeed: string;

  nonce: number;

  game: Game;

  rows: PlinkoRows;

  risk: Risk;

  wheelSize: WheelSize;

  mines: number;

  direction: "OVER" | "UNDER";

  threshold: number;

  rouletteNumber: number;

  count: number;

  amount: number;

  slotAmount?: number;
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(
    bytes,

    (item) => item.toString(16).padStart(2, "0"),
  ).join("");
}

export function calculateFairOutcome(
  input: FairCalculatorInput,
) {
  const serverSeed = input.serverSeed
    .trim()
    .toLowerCase();

  const clientSeed = input.clientSeed.trim();

  if (!/^[a-f0-9]{64}$/.test(serverSeed)) {
    throw new Error(
      "Server Seed должен содержать 64 шестнадцатеричных символа.",
    );
  }

  if (
    !clientSeed ||
    clientSeed.length > 64
  ) {
    throw new Error(
      "Недопустимый Client Seed.",
    );
  }

  if (
    !Number.isSafeInteger(input.nonce) ||
    input.nonce < 0
  ) {
    throw new Error(
      "Nonce должен быть неотрицательным целым числом.",
    );
  }

  if (
    !Number.isInteger(input.mines) ||
    input.mines < 1 ||
    input.mines > 24
  ) {
    throw new Error(
      "Количество мин должно быть от 1 до 24.",
    );
  }

  if (
    !Number.isInteger(input.threshold) ||
    input.threshold < 2 ||
    input.threshold > 12 ||
    (
      input.direction === "OVER" &&
      input.threshold === 12
    ) ||
    (
      input.direction === "UNDER" &&
      input.threshold === 2
    )
  ) {
    throw new Error(
      "Недопустимый порог Dice.",
    );
  }

  if (
    !Number.isInteger(input.count) ||
    input.count < 1 ||
    input.count > 32
  ) {
    throw new Error(
      "Количество шаров должно быть от 1 до 32.",
    );
  }

  if (
    !Number.isInteger(input.rouletteNumber) ||
    input.rouletteNumber < 0 ||
    input.rouletteNumber > 36
  ) {
    throw new Error(
      "Число рулетки должно быть от 0 до 36.",
    );
  }

  const seed = {
    serverSeed,

    clientSeed,

    nonce: input.nonce,
  };

  const hash = commitment(serverSeed);

  const hmac = bytesToHex(
    fairBlock(seed, input.game, 0),
  );

  function outcome() {
    switch (input.game) {
      case "CRASH":
        return {
          game: "CRASH",

          crashX100: crashPoint(seed),
        };

      case "ROULETTE":
        return playRoulette(seed, [
          {
            choice: {
              kind: "STRAIGHT",

              number: input.rouletteNumber,
            },

            amount: input.amount,
          },
        ]);

      case "PLINKO":
        return playPlinko(seed, {
          rows: input.rows,

          risk: input.risk,

          amount: input.amount,

          count: input.count,
        });

      case "MINES":
        return {
          game: "MINES",

          mines: input.mines,

          positions: generateMinefield(
            seed,

            input.mines,
          ),
        };

      case "WHEEL":
        return playWheel(
          seed,

          input.wheelSize,

          input.risk,
        );

      case "SLOTS": {
        const amount = input.slotAmount ?? 1000;

        if (!validSlotStake(amount)) {
          throw new Error(
            "Ставка Neon Fortune должна быть кратна 0.10 DEMO",
          );
        }

        return playSlots(seed, amount);
      }

      case "DICE":
        return playDice(
          seed,

          input.direction,

          input.threshold,
        );
    }
  }

  return {
    commitment: hash,

    hmac,

    outcome: outcome(),
  };
}
