import type {
  RoulettePosition
} from "./roulette";

export const GAMES = [
  "CRASH",
  "ROULETTE",
  "MINES",
  "DICE"
] as const;

export type Game = typeof GAMES[number];

export type CrashPhase =
  | "WAITING"
  | "FLYING"
  | "CRASHED";

export type RouletteKind =
  | "straight"
  | "red"
  | "black"
  | "even"
  | "odd"
  | "dozen"
  | "column";

export interface RouletteChoice {
  kind: RouletteKind;
  value?: number;
}

export interface CrashState {
  roundId: string;
  phase: CrashPhase;
  multiplier: number;
  startsAt: number;
  serverTime: number;
  commitment: string;
  clientSeed: string;
  nonce: number;
  history: {
    id: string;
    multiplier: number;
  }[];
}

export interface MineResult {
  positions: number[];
  opened: number[];
  explodedCell: number | null;
}

export interface BetView {
  id: string;
  roundId: string;
  game: Game;
  amount: number;
  payout: number;
  multiplier: number;
  status: string;
  outcome: number | null;

  mineResult?: MineResult;
}

export interface MineView {
  roundId: string;
  mines: number;
  amount: number;
  opened: number[];
  multiplier: number;
}

export interface Player {
  id: string;
  name: string;
  balance: number;
  clientSeed: string;
  commitment: string;
  nonce: number;
  faucetAt: number;
  crashBet: BetView | null;
  mine: MineView | null;
  history: BetView[];
}

export interface ChatMessage {
  id: string;
  name: string;
  text: string;
  time: number;
}

export interface LiveBet {
  userId: string;
  betId: string;
  name: string;
  game: Game;
  amount: number;
  payout: number;
  multiplier: number;
}

export interface FairProof {
  id: string;
  game: Game;
  commitment: string;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  outcome: number;
  mines?: number[];
  mineCount?: number;
}

export type Action =
  | {
      type: "crash";
      amount: number;
      roundId: string;
      autoCashout: number;
    }
  | {
      type: "cashout";
      roundId: string;
    }
  | {
      type: "roulette";
      nonce: number;
      positions: RoulettePosition[];
    }
  | {
      type: "dice";
      amount: number;
      nonce: number;
      face: number;
    }
  | {
      type: "mines";
      amount: number;
      nonce: number;
      mines: number;
    }
  | {
      type: "reveal";
      roundId: string;
      cell: number;
      revision: number;
    }
  | {
      type: "collect";
      roundId: string;
    }
  | {
      type: "faucet";
    }
  | {
      type: "seed";
      seed: string;
    };

export type Reply<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface ServerEvents {
  "player:state": (state: Player) => void;
  "crash:tick": (state: CrashState) => void;
  "crash:boom": (state: CrashState) => void;
  "roulette:spin": (bet: BetView) => void;
  "chat:message": (message: ChatMessage) => void;
  "chat:history": (messages: ChatMessage[]) => void;
  "live:bet": (bet: LiveBet) => void;
  "server:error": (message: string) => void;
}

export interface ClientEvents {
  "bet:place": (
    action: Action,
    ack: (result: Reply<Player>) => void
  ) => void;

  "fair:verify": (
    roundId: string,
    ack: (result: Reply<FairProof>) => void
  ) => void;

  "chat:send": (text: string) => void;
  "player:sync": () => void;
}

export const MIN_BET = 10;
export const MAX_BET = 100_000;
export const INITIAL_BALANCE = 1_000_000;
export const FAUCET_AMOUNT = 100_000;
export const FAUCET_COOLDOWN = 60_000;

export function credits(value: number): string {
  return (value / 100).toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export function multiplier(value: number): string {
  return `${(value / 100).toFixed(2)}×`;
}
