import type { SlotsResult } from "./math/slots";

import type {
  Game,
  Risk,
  PlinkoRows,
  WheelSize
} from "./constants";

import type {
  Command,
  RoulettePosition
} from "./schemas";

export interface SeedInput {
  serverSeed: string;
  clientSeed: string;
  nonce: number;
}

export interface PublicSeed {
  commitment: string;
  clientSeed: string;
  nonce: number;
  version: string;
}

export interface CrashResult {
  game: "CRASH";
  crashX100: number;
}

export interface RouletteResult {
  game: "ROULETTE";

  number: number;

  positions: Array<
    RoulettePosition & {
      multiplier: number;
      payout: number;
    }
  >;
}

export interface PlinkoBall {
  index: number;

  path: Array<0 | 1>;

  bucket: number;

  multiplier: number;

  payout: number;
}

export interface PlinkoResult {
  game: "PLINKO";

  rows: PlinkoRows;
  risk: Risk;

  table: number[];

  balls: PlinkoBall[];
}

export interface MinesResult {
  game: "MINES";

  mines: number;

  positions: number[];

  opened: number[];

  explodedCell: number | null;
}

export interface WheelResult {
  game: "WHEEL";

  size: WheelSize;
  risk: Risk;

  sector: number;

  multiplier: number;

  ticket: number;
}

export interface DiceResult {
  game: "DICE";

  dice: [number, number];

  sum: number;

  direction: "OVER" | "UNDER";

  threshold: number;

  winningOutcomes: number;

  multiplier: number;
}

export type GameResult =
  | CrashResult
  | RouletteResult
  | PlinkoResult
  | MinesResult
  | WheelResult
  | DiceResult
  | SlotsResult;

export interface FairProof extends SeedInput {
  roundId: string;

  version: string;

  commitment: string;

  game: Game;

  result: GameResult;

  input: unknown;

  createdAt: number;
  finishedAt: number;
}

export type BetStatus =
  | "ACTIVE"
  | "WON"
  | "LOST"
  | "REFUNDED";

export interface BetView {
  id: string;

  roundId: string;

  game: Game;

  slot: number;

  stake: number;

  payout: number;

  multiplier: number;

  status: BetStatus;

  createdAt: number;

  settledAt: number | null;

  result: GameResult | null;
}

export interface CrashBetView {
  id: string;

  roundId: string;

  slot: 0 | 1;

  stake: number;

  autoCashoutX100: number;
}

export interface MinesView {
  roundId: string;

  stake: number;

  mines: number;

  opened: number[];

  revision: number;

  multiplier: number;

  nextMultiplier: number | null;

  commitment: string;
}

export interface PlayerState {
  id: string;

  name: string;

  isBot: boolean;

  balance: number;

  revision: number;

  seed: PublicSeed;

  faucetAvailableAt: number;

  crashBets: CrashBetView[];

  mines: MinesView | null;

  history: BetView[];
}

export type CrashPhase =
  | "WAITING"
  | "FLYING"
  | "CRASHED";

export interface CrashHistoryEntry {
  roundId: string;

  crashX100: number;
}

export interface CrashState {
  roundId: string;

  phase: CrashPhase;

  seed: PublicSeed;

  startsAt: number;

  serverTime: number;

  elapsedMs: number;

  multiplierX100: number;

  history: CrashHistoryEntry[];
}

export interface LiveBet {
  id: string;

  userId: string;

  name: string;

  isBot: boolean;

  game: Game;

  stake: number;

  payout: number;

  multiplier: number;

  time: number;
}

export interface ChatItem {
  id: string;

  userId: string;

  name: string;

  isBot: boolean;

  text: string;

  time: number;
}

export interface Snapshot {
  player: PlayerState;

  crash: CrashState;

  chat: ChatItem[];

  feed: LiveBet[];

  serverTime: number;
}

export interface CommandReceipt {
  requestId: string;

  roundId: string | null;

  betId: string | null;

  replayed: boolean;
}

export type Reply<T> =
  | {
      ok: true;
      data: T;
    }

  | {
      ok: false;
      code: string;
      message: string;
    };

export interface ServerToClientEvents {
  "session:snapshot": (
    snapshot: Snapshot
  ) => void;

  "player:state": (
    state: PlayerState
  ) => void;

  "crash:tick": (
    state: CrashState
  ) => void;

  "crash:boom": (
    state: CrashState
  ) => void;

  "game:settled": (
    bet: BetView
  ) => void;

  "live:bet": (
    bet: LiveBet
  ) => void;

  "chat:message": (
    item: ChatItem
  ) => void;

  "server:error": (
    message: string
  ) => void;
}

export interface ClientToServerEvents {
  "game:command": (
    command: Command,
    ack: (
      response: Reply<CommandReceipt>
    ) => void
  ) => void;

  "session:sync": () => void;

  "fair:verify": (
    roundId: string,
    ack: (
      response: Reply<FairProof>
    ) => void
  ) => void;

  "chat:send": (
    text: string,
    ack: (
      response: Reply<ChatItem>
    ) => void
  ) => void;

  "clock:ping": (
    ack: (serverTime: number) => void
  ) => void;
}

export interface SocketData {
  userId: string;
  name: string;
}
