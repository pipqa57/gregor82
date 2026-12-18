import {
  config as loadEnvironment
} from "dotenv";

import {
  dirname,
  resolve
} from "node:path";

import {
  fileURLToPath
} from "node:url";

import { z } from "zod";

const folder = dirname(
  fileURLToPath(import.meta.url)
);

loadEnvironment({
  path: resolve(folder, "../../../.env")
});

const schema = z.object({
  NODE_ENV: z.enum([
    "development",
    "production",
    "test"
  ]).default("development"),

  SERVER_HOST: z.string()
    .default("127.0.0.1"),

  SERVER_PORT: z.coerce.number()
    .int()
    .min(1)
    .max(65535)
    .default(4000),

  WEB_ORIGIN: z.string()
    .url()
    .default("http://localhost:3000"),

  DATABASE_URL: z.string()
    .min(1)
    .default("file:./neon-orbit.db"),

  BOTS_ENABLED: z.enum([
    "true",
    "false"
  ]).default("false")
    .transform(value => value === "true"),

  BOT_COUNT: z.coerce.number()
    .int()
    .min(0)
    .max(32)
    .default(8),

  FAUCET_AMOUNT: z.coerce.number()
    .int()
    .positive()
    .max(10_000_000)
    .default(100000),

  FAUCET_COOLDOWN_MS: z.coerce.number()
    .int()
    .min(1000)
    .default(60000),

  CRASH_WAIT_MS: z.coerce.number()
    .int()
    .min(1000)
    .default(5000),

  CRASH_END_MS: z.coerce.number()
    .int()
    .min(500)
    .default(3000),

  RATE_LIMIT_PER_SECOND: z.coerce.number()
    .int()
    .min(5)
    .max(100)
    .default(30)
});

export const config = schema.parse(
  process.env
);

process.env.DATABASE_URL =
  config.DATABASE_URL;
