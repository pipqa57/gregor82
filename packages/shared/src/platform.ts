import type {
  BetView,
  PlayerState,
} from "./contracts";

import type { Game } from "./constants";

export const AVATARS = [
  "ORBIT",
  "NOVA",
  "PRISM",
  "ECLIPSE",
  "PULSE",
  "ZENITH",
] as const;

export type AvatarId = typeof AVATARS[number];

export interface PlayerIdentity {
  id: string;

  name: string;

  avatar: AvatarId;
}

export interface PlayerStatistics {
  totalWagered: number;

  totalPayout: number;

  netProfit: number;

  settledBets: number;

  winningBets: number;

  winRate: number;

  biggestMultiplier: number;

  favoriteGame: Game | null;
}

export interface PlatformProfile {
  identity: PlayerIdentity;

  statistics: PlayerStatistics;

  revision: PlayerState["revision"];
}

export interface ProfileHistoryPage {
  items: BetView[];

  total: number;

  limit: number;

  offset: number;
}

export interface LedgerItem {
  id: string;

  betId: string | null;

  kind: string;

  delta: number;

  balance: number;

  createdAt: number;
}

export interface LedgerPage {
  items: LedgerItem[];

  total: number;

  limit: number;

  offset: number;
}

export interface LeaderboardRow {
  player: PlayerIdentity;

  totalWagered: number;

  netProfit: number;

  settledBets: number;

  biggestMultiplier: number;
}

export interface PlatformOverview {
  online: number;

  botsOnline: number;

  leaderboard: LeaderboardRow[];
}

export interface UpdateIdentityInput {
  name: string;

  avatar: AvatarId;
}
