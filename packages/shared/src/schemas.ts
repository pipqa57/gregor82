import { z } from "zod";

import {
  MAX_CRASH_X100,
  MAX_PLINKO_BATCH,
  MAX_ROULETTE_POSITIONS,
  MAX_STAKE,
  MIN_STAKE,
  RISKS,
  SLOT_STAKE_STEP
} from "./constants";

const stake = z.number()
  .int()
  .min(MIN_STAKE)
  .max(MAX_STAKE);

const nonce = z.number()
  .int()
  .nonnegative()
  .max(2_147_483_646);

const roundId = z.string()
  .min(1)
  .max(100);

const requestId = z.string().uuid();

const slot = z.union([
  z.literal(0),
  z.literal(1)
]);

const sector = z.number()
  .int()
  .min(0)
  .max(36);

const group = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3)
]);

export const riskSchema = z.enum(RISKS);

export const rouletteChoiceSchema =
  z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("STRAIGHT"),
      number: sector
    }).strict(),

    z.object({
      kind: z.literal("SPLIT"),
      a: sector,
      b: sector
    }).strict(),

    z.object({
      kind: z.literal("RED")
    }).strict(),

    z.object({
      kind: z.literal("BLACK")
    }).strict(),

    z.object({
      kind: z.literal("EVEN")
    }).strict(),

    z.object({
      kind: z.literal("ODD")
    }).strict(),

    z.object({
      kind: z.literal("LOW")
    }).strict(),

    z.object({
      kind: z.literal("HIGH")
    }).strict(),

    z.object({
      kind: z.literal("DOZEN"),
      group
    }).strict(),

    z.object({
      kind: z.literal("COLUMN"),
      group
    }).strict()
  ]);

export type RouletteChoice = z.infer<
  typeof rouletteChoiceSchema
>;

export const roulettePositionSchema = z.object({
  choice: rouletteChoiceSchema,
  amount: stake
}).strict();

export type RoulettePosition = z.infer<
  typeof roulettePositionSchema
>;

export const commandSchema =
  z.discriminatedUnion("type", [
    z.object({
      type: z.literal("CRASH_BET"),
      requestId,
      roundId,
      slot,
      amount: stake,

      autoCashoutX100: z.union([
        z.literal(0),
        z.number()
          .int()
          .min(101)
          .max(MAX_CRASH_X100 - 1)
      ])
    }).strict(),

    z.object({
      type: z.literal("CRASH_CASHOUT"),
      requestId,
      roundId,
      slot
    }).strict(),

    z.object({
      type: z.literal("ROULETTE_SPIN"),
      requestId,
      nonce,

      positions: z.array(
        roulettePositionSchema
      ).min(1).max(MAX_ROULETTE_POSITIONS)
    }).strict(),

    z.object({
      type: z.literal("PLINKO_DROP"),
      requestId,
      nonce,
      amount: stake,

      rows: z.union([
        z.literal(8),
        z.literal(12),
        z.literal(16)
      ]),

      risk: riskSchema,

      count: z.number()
        .int()
        .min(1)
        .max(MAX_PLINKO_BATCH)
    }).strict(),

    z.object({
      type: z.literal("MINES_START"),
      requestId,
      nonce,
      amount: stake,

      mines: z.number()
        .int()
        .min(1)
        .max(24)
    }).strict(),

    z.object({
      type: z.literal("MINES_REVEAL"),
      requestId,
      roundId,

      cell: z.number()
        .int()
        .min(0)
        .max(24),

      revision: z.number()
        .int()
        .min(0)
        .max(24)
    }).strict(),

    z.object({
      type: z.literal("MINES_COLLECT"),
      requestId,
      roundId
    }).strict(),

    z.object({
      type: z.literal("WHEEL_SPIN"),
      requestId,
      nonce,

      amount: stake,

      size: z.union([
        z.literal(24),
        z.literal(32)
      ]),

      risk: riskSchema
    }).strict(),

    z.object({
      type: z.literal("DICE_ROLL"),
      requestId,
      nonce,

      amount: stake,

      direction: z.enum([
        "OVER",
        "UNDER"
      ]),

      threshold: z.number()
        .int()
        .min(2)
        .max(12)
    }).strict(),

    z.object({
      type: z.literal("FAUCET"),
      requestId
    }).strict(),

    z.object({
      type: z.literal("SET_CLIENT_SEED"),
      requestId,

      clientSeed: z.string()
        .trim()
        .min(1)
        .max(64)
        .regex(/^[a-zA-Z0-9._:-]+$/)
    }).strict()
  ]);

export type Command = z.infer<
  typeof commandSchema
>;

export type CrashCommand = Extract<
  Command,
  {
    type:
      | "CRASH_BET"
      | "CRASH_CASHOUT"
  }
>;

export type PersonalCommand = Exclude<
  Command,
  CrashCommand
>;

export const chatSchema = z.string()
  .trim()
  .min(1)
  .max(200);


export const slotsSpinSchema = z.object({
  type: z.literal("SLOTS_SPIN"),

  requestId: z.string().uuid(),

  nonce: z.number()
    .int()
    .nonnegative()
    .safe(),

  amount: z.number()
    .int()
    .min(MIN_STAKE)
    .max(MAX_STAKE)
    .multipleOf(SLOT_STAKE_STEP),
}).strict();

export type SlotsSpinCommand = z.infer<
  typeof slotsSpinSchema
>;
