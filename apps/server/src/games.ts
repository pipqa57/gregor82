import { settleSlots } from "./slots";
import {
  FAIR_VERSION,

  MULTIPLIER_SCALE,

  calculatePayout,

  commitment,

  playRoulette,

  validateRoulettePositions,

  playPlinko,

  playWheel,

  playDice,

  startMinefield,

  revealMineCell,

  mineMultiplier,

  type GameResult,

  type MinesResult,

  type PersonalCommand
} from "@orbit/shared";

import {
  config
} from "./config";

import {
  integer,
  type Tx
} from "./db";

import {
  secret
} from "./sessions";

import {
  changeBalance,
  createBet,
  settleBet,
  mutateOnce,

  type MutationResult
} from "./ledger";

type MineCommand = Extract<
  PersonalCommand,
  {
    type:
      | "MINES_REVEAL"
      | "MINES_COLLECT"
  }
>;

async function continueMines(
  tx: Tx,
  userId: string,
  command: MineCommand
): Promise<MutationResult> {
  const bet = await tx.bet.findFirst({
    where: {
      userId,

      roundId: command.roundId,

      status: "ACTIVE",

      round: {
        game: "MINES",

        status: "ACTIVE"
      }
    },

    include: {
      round: true
    }
  });

  if (!bet) {
    throw new Error("NO_ACTIVE_MINEFIELD");
  }

  let field = JSON.parse(
    bet.round.result
  ) as MinesResult;

  if (command.type === "MINES_REVEAL") {
    if (
      command.revision !== field.opened.length
    ) {
      throw new Error("STALE_MINE_REVISION");
    }

    field = revealMineCell(
      field,
      command.cell
    );
  }

  const exploded =
    field.explodedCell !== null;

  const cleared =
    field.opened.length === 25 - field.mines;

  const collected =
    command.type === "MINES_COLLECT";

  const finished =
    exploded ||
    cleared ||
    collected;

  await tx.round.update({
    where: {
      id: bet.roundId
    },

    data: {
      result: JSON.stringify(field),

      status: finished
        ? "FINISHED"
        : "ACTIVE",

      finishedAt: finished
        ? new Date()
        : null
    }
  });

  if (finished) {
    const multiplier = exploded
      ? 0
      : mineMultiplier(
          field.mines,
          field.opened.length
        );

    const payout = calculatePayout(
      integer(bet.stake),
      multiplier
    );

    const refunded =
      collected &&
      field.opened.length === 0;

    await settleBet(
      tx,

      bet,

      payout,

      multiplier,

      refunded
        ? "REFUNDED"
        : exploded
          ? "LOST"
          : "WON"
    );
  } else {
    await tx.user.update({
      where: {
        id: userId
      },

      data: {
        revision: {
          increment: 1
        }
      }
    });
  }

  return {
    roundId: bet.roundId,

    betId: bet.id
  };
}

export async function executePersonal(
  userId: string,

  command: PersonalCommand
) {
  return mutateOnce(
    userId,
    command,

    async tx => {
      const user = await tx.user.findUniqueOrThrow({
        where: {
          id: userId
        }
      });

      if (command.type === "FAUCET") {
        const now = Date.now();

        const availableAt =
          (user.faucetAt?.getTime() ?? 0) +
          config.FAUCET_COOLDOWN_MS;

        if (now < availableAt) {
          throw new Error("FAUCET_COOLDOWN");
        }

        await tx.user.update({
          where: {
            id: userId
          },

          data: {
            faucetAt: new Date(now)
          }
        });

        await changeBalance(
          tx,

          userId,

          config.FAUCET_AMOUNT,

          "FAUCET"
        );

        return {
          roundId: null,
          betId: null
        };
      }

      if (command.type === "SET_CLIENT_SEED") {
        await tx.user.update({
          where: {
            id: userId
          },

          data: {
            clientSeed: command.clientSeed,

            revision: {
              increment: 1
            }
          }
        });

        return {
          roundId: null,
          betId: null
        };
      }

      if (
        command.type === "MINES_REVEAL" ||
        command.type === "MINES_COLLECT"
      ) {
        return continueMines(
          tx,
          userId,
          command
        );
      }

      if (user.nonce !== command.nonce) {
        throw new Error("STALE_NONCE");
      }

      const seed = {
        serverSeed: user.serverSeed,

        clientSeed: user.clientSeed,

        nonce: user.nonce
      };

      let result: GameResult;

      let stake: number;

      let payout = 0;

      let multiplier = 0;

      switch (command.type) {
        case "ROULETTE_SPIN": {
          stake = validateRoulettePositions(
            command.positions
          );

          const roulette = playRoulette(
            seed,
            command.positions
          );

          result = roulette;

          payout = roulette.positions.reduce(
            (sum, item) => sum + item.payout,
            0
          );

          multiplier = Math.floor(
            payout *
            MULTIPLIER_SCALE /
            stake
          );

          break;
        }

        case "PLINKO_DROP": {
          const plinko = playPlinko(
            seed,
            command
          );

          result = plinko;

          stake =
            command.amount *
            command.count;

          payout = plinko.balls.reduce(
            (sum, ball) => sum + ball.payout,
            0
          );

          multiplier = Math.floor(
            payout *
            MULTIPLIER_SCALE /
            stake
          );

          break;
        }

        case "WHEEL_SPIN": {
          const wheel = playWheel(
            seed,
            command.size,
            command.risk
          );

          result = wheel;

          stake = command.amount;

          multiplier = wheel.multiplier;

          payout = calculatePayout(
            stake,
            multiplier
          );

          break;
        }

        case "DICE_ROLL": {
          const dice = playDice(
            seed,
            command.direction,
            command.threshold
          );

          result = dice;

          stake = command.amount;

          multiplier = dice.multiplier;

          payout = calculatePayout(
            stake,
            multiplier
          );

          break;
        }

        case "MINES_START": {
          const active =
            await tx.bet.findFirst({
              where: {
                userId,

                status: "ACTIVE",

                round: {
                  game: "MINES"
                }
              }
            });

          if (active) {
            throw new Error("MINES_ALREADY_ACTIVE");
          }

          result = startMinefield(
            seed,
            command.mines
          );

          stake = command.amount;

          break;
        }
      }

      const instant =
        result.game !== "MINES";

      const round = await tx.round.create({
        data: {
          game: result.game,

          version: FAIR_VERSION,

          status: instant
            ? "FINISHED"
            : "ACTIVE",

          ...seed,

          commitment: commitment(
            seed.serverSeed
          ),

          input: JSON.stringify(command),

          result: JSON.stringify(result),

          finishedAt: instant
            ? new Date()
            : null
        }
      });

      const bet = await createBet(
        tx,

        {
          userId,

          roundId: round.id,

          stake,

          batch: result.game === "PLINKO"
        }
      );

      if (instant) {
        await settleBet(
          tx,
          bet,
          payout,
          multiplier
        );
      }

      const rotated = await tx.user.updateMany({
        where: {
          id: userId,

          nonce: command.nonce
        },

        data: {
          nonce: {
            increment: 1
          },

          serverSeed: secret()
        }
      });

      if (rotated.count !== 1) {
        throw new Error("STALE_NONCE");
      }

      return {
        roundId: round.id,

        betId: bet.id
      };
    }
  );
}
