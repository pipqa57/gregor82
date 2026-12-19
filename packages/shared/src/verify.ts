import {
  playSlots,
  validSlotStake,
} from "./math/slots";

import {
  FAIR_VERSION
} from "./constants";

import {
  commitment
} from "./fair";

import {
  commandSchema
} from "./schemas";

import type {
  FairProof,
  GameResult
} from "./contracts";

import {
  crashPoint
} from "./math/crash";

import {
  playRoulette
} from "./math/roulette";

import {
  playPlinko
} from "./math/plinko";

import {
  generateMinefield
} from "./math/mines";

import {
  playWheel
} from "./math/wheel";

import {
  playDice
} from "./math/dice";

export interface VerificationResult {
  valid: boolean;

  hashMatches: boolean;

  resultMatches: boolean;

  priorCommitmentMatches: boolean | null;

  computed: GameResult | null;

  error: string | null;
}

function canonical(value: unknown): string {
  if (
    value === null ||
    typeof value !== "object"
  ) {
    return JSON.stringify(value) ?? "null";
  }

  if (Array.isArray(value)) {
    return "[" +
      value.map(canonical).join(",") +
      "]";
  }

  const object = value as Record<string, unknown>;

  const keys = Object.keys(object).sort();

  return "{" +
    keys.map(key =>
      JSON.stringify(key) +
      ":" +
      canonical(object[key])
    ).join(",") +
    "}";
}

export function verifyRound(
  proof: FairProof,
  priorCommitment?: string
): VerificationResult {
  try {
    if (proof.version !== FAIR_VERSION) {
      throw new Error("UNKNOWN_FAIR_VERSION");
    }

    const hash = commitment(
      proof.serverSeed
    );

    const hashMatches =
      hash === proof.commitment;

    const priorCommitmentMatches =
      priorCommitment === undefined
        ? null
        : priorCommitment.toLowerCase() === hash;

    const seed = {
      serverSeed: proof.serverSeed,
      clientSeed: proof.clientSeed,
      nonce: proof.nonce
    };

    let computed: GameResult;

    if (proof.game === "CRASH") {
      computed = {
        game: "CRASH",
        crashX100: crashPoint(seed)
      };
    } else {
      const input = commandSchema.parse(
        proof.input
      );

      if (
        !("nonce" in input) ||
        input.nonce !== proof.nonce
      ) {
        throw new Error("NONCE_MISMATCH");
      }

      switch (proof.game) {
        case "ROULETTE": {
          if (input.type !== "ROULETTE_SPIN") {
            throw new Error("INPUT_MISMATCH");
          }

          computed = playRoulette(
            seed,
            input.positions
          );

          break;
        }

        case "PLINKO": {
          if (input.type !== "PLINKO_DROP") {
            throw new Error("INPUT_MISMATCH");
          }

          computed = playPlinko(
            seed,
            input
          );

          break;
        }

        case "WHEEL": {
          if (input.type !== "WHEEL_SPIN") {
            throw new Error("INPUT_MISMATCH");
          }

          computed = playWheel(
            seed,
            input.size,
            input.risk
          );

          break;
        }

        case "DICE": {
          if (input.type !== "DICE_ROLL") {
            throw new Error("INPUT_MISMATCH");
          }

          computed = playDice(
            seed,
            input.direction,
            input.threshold
          );

          break;
        }

        case "MINES": {
          if (
            input.type !== "MINES_START" ||
            proof.result.game !== "MINES"
          ) {
            throw new Error("INPUT_MISMATCH");
          }

          const positions = generateMinefield(
            seed,
            input.mines
          );

          const opened = proof.result.opened;

          const hit = proof.result.explodedCell;

          if (
            new Set(opened).size !== opened.length ||
            opened.some(cell =>
              !Number.isInteger(cell) ||
              cell < 0 ||
              cell >= 25 ||
              positions.includes(cell)
            ) ||
            (
              hit !== null &&
              !positions.includes(hit)
            )
          ) {
            throw new Error("INVALID_MINE_HISTORY");
          }

          computed = {
            game: "MINES",

            mines: input.mines,

            positions,

            opened,

            explodedCell: hit
          };

          break;
        }
      }
    }

    const resultMatches =
      canonical(computed) ===
      canonical(proof.result);

    return {
      valid:
        hashMatches &&
        resultMatches &&
        priorCommitmentMatches !== false,

      hashMatches,

      resultMatches,

      priorCommitmentMatches,

      computed,

      error: null
    };
  } catch (error) {
    return {
      valid: false,

      hashMatches: false,

      resultMatches: false,

      priorCommitmentMatches: null,

      computed: null,

      error: error instanceof Error
        ? error.message
        : "VERIFICATION_FAILED"
    };
  }
}
