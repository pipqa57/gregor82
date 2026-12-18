import { create } from "zustand";

import type {
  BetView,
  ChatItem,
  CrashState,
  Game,
  LiveBet,
  PlayerState,
  Snapshot,
} from "@orbit/shared";

import {
  createPresentation,
  persistPresentations,
  restorePresentations,
  visibleFeed,
  visibleHistory,
  type PresentationJob,
} from "@/lib/presentation/timeline";

import {
  rememberCrashSeed,
  rememberPlayerSeed,
} from "@/lib/presentation/commitments";

import { serverClock } from "@/lib/network/clock";

import { sound } from "@/lib/audio/SoundEngine";

export type ConnectionState =
  | "CONNECTING"
  | "ONLINE"
  | "RECONNECTING"
  | "OFFLINE";

export type NotificationKind =
  | "success"
  | "error"
  | "info";

export interface Notification {
  id: string;

  message: string;

  kind: NotificationKind;
}

export interface AmbientPulse {
  color: string;
  createdAt: number;
  duration: number;
}

interface OrbitState {
  connection: ConnectionState;
  connectionError: string | null;

  player: PlayerState | null;
  crash: CrashState | null;

  displayedBalance: number;

  selectedGame: Game | null;

  jobs: PresentationJob[];

  history: BetView[];

  rawFeed: LiveBet[];
  feed: LiveBet[];

  chat: ChatItem[];

  notifications: Notification[];

  pendingCommands: number;

  liveOpen: boolean;
  liveTab: "bets" | "chat";

  fairOpen: boolean;
  fairRoundId: string | null;

  ambientPulse: AmbientPulse | null;

  setConnection: (
    value: ConnectionState,
    error?: string | null,
  ) => void;

  applySnapshot: (snapshot: Snapshot) => void;

  applyPlayer: (player: PlayerState) => void;

  applyCrash: (crash: CrashState) => void;

  receiveSettlement: (bet: BetView) => void;

  receiveFeed: (bet: LiveBet) => void;

  receiveChat: (message: ChatItem) => void;

  updatePresentations: (now: number) => void;

  selectGame: (game: Game | null) => void;

  changePending: (delta: number) => void;

  setLiveOpen: (open: boolean) => void;

  setLiveTab: (tab: "bets" | "chat") => void;

  openFair: (roundId?: string) => void;

  closeFair: () => void;

  notify: (
    message: string,
    kind?: NotificationKind,
  ) => void;

  dismissNotification: (id: string) => void;

  pulse: (
    color: string,
    duration?: number,
  ) => void;
}

function presentationBalance(
  player: PlayerState,
  jobs: PresentationJob[],
): number {
  const settledIds = new Set(
    player.history.map((bet) => bet.id),
  );

  let hiddenPayouts = 0;

  for (const job of jobs) {
    const bet = job.bet;

    const includedInState =
      settledIds.has(bet.id) ||
      (
        player.history.length >= 30 &&
        bet.settledAt !== null &&
        bet.settledAt <=
          (
            player.history[
              player.history.length - 1
            ]?.settledAt ?? 0
          )
      );

    if (includedInState) {
      hiddenPayouts += bet.payout;
    }
  }

  return Math.max(
    0,
    player.balance - hiddenPayouts,
  );
}

function mergeHistory(
  previous: BetView[],
  next: BetView[],
): BetView[] {
  const entries = new Map<string, BetView>();

  for (const bet of [...previous, ...next]) {
    entries.set(bet.id, bet);
  }

  return [...entries.values()]
    .sort(
      (a, b) =>
        (b.settledAt ?? 0) -
        (a.settledAt ?? 0),
    )
    .slice(0, 100);
}

const seenSettlements = new Set<string>();

function markSeen(id: string): void {
  seenSettlements.add(id);

  if (seenSettlements.size > 1000) {
    const first =
      seenSettlements.values().next().value;

    if (first !== undefined) {
      seenSettlements.delete(first);
    }
  }
}

export const useOrbit = create<OrbitState>(
  (set, get) => ({
    connection: "CONNECTING",
    connectionError: null,

    player: null,
    crash: null,

    displayedBalance: 0,

    selectedGame: null,

    jobs: [],

    history: [],

    rawFeed: [],
    feed: [],

    chat: [],

    notifications: [],

    pendingCommands: 0,

    liveOpen: false,
    liveTab: "bets",

    fairOpen: false,
    fairRoundId: null,

    ambientPulse: null,

    setConnection: (
      connection,
      connectionError = null,
    ) => {
      set({
        connection,
        connectionError,
      });
    },

    applySnapshot: (snapshot) => {
      serverClock.initialize(
        snapshot.serverTime,
      );

      const now = serverClock.now();

      const previous = get();

      const samePlayer =
        previous.player?.id ===
        snapshot.player.id;

      const player =
        samePlayer &&
        previous.player &&
        previous.player.revision >
          snapshot.player.revision
          ? previous.player
          : snapshot.player;

      rememberPlayerSeed(player);
      rememberCrashSeed(snapshot.crash);

      const restored = restorePresentations(
        player.id,
        player.history,
        now,
      );

      const merged = new Map<
        string,
        PresentationJob
      >();

      for (const job of restored) {
        merged.set(job.id, job);
      }

      if (samePlayer) {
        for (const job of previous.jobs) {
          if (job.endsAt > now) {
            merged.set(job.id, job);
          }
        }
      }

      const jobs = [...merged.values()];

      for (const bet of player.history) {
        markSeen(bet.id);
      }

      for (const job of jobs) {
        markSeen(job.id);
      }

      persistPresentations(
        player.id,
        jobs,
      );

      set({
        connection: "ONLINE",
        connectionError: null,

        player,

        crash:
          previous.crash &&
          previous.crash.serverTime >
            snapshot.crash.serverTime
            ? previous.crash
            : snapshot.crash,

        displayedBalance:
          presentationBalance(player, jobs),

        jobs,

        history: visibleHistory(
          mergeHistory(
            samePlayer ? previous.history : [],
            player.history,
          ),
          jobs,
        ),

        rawFeed: snapshot.feed,

        feed: visibleFeed(
          snapshot.feed,
          jobs,
          player.id,
        ),

        chat: snapshot.chat,
      });
    },

    applyPlayer: (player) => {
      const state = get();

      if (
        state.player &&
        state.player.id === player.id &&
        player.revision <
          state.player.revision
      ) {
        return;
      }

      rememberPlayerSeed(player);

      set({
        player,

        displayedBalance:
          presentationBalance(
            player,
            state.jobs,
          ),

        history: visibleHistory(
          mergeHistory(
            state.history,
            player.history,
          ),
          state.jobs,
        ),
      });
    },

    applyCrash: (crash) => {
      const previous = get().crash;

      if (
        previous &&
        crash.serverTime <
          previous.serverTime
      ) {
        return;
      }

      if (
        previous?.roundId !== crash.roundId ||
        previous.phase !== crash.phase
      ) {
        rememberCrashSeed(crash);

        if (
          crash.phase === "CRASHED" &&
          previous?.phase === "FLYING" &&
          get().selectedGame === "CRASH"
        ) {
          get().pulse("#FF365C", 950);

          sound.explosion();
        }
      }

      if (
        previous?.roundId === crash.roundId &&
        previous.phase === "CRASHED" &&
        crash.phase !== "CRASHED"
      ) {
        return;
      }

      set({ crash });
    },

    receiveSettlement: (bet) => {
      if (
        seenSettlements.has(bet.id) ||
        bet.status === "ACTIVE"
      ) {
        return;
      }

      markSeen(bet.id);

      const state = get();

      const now = serverClock.now();

      const job = createPresentation(
        bet,
        now,
      );

      if (job.endsAt <= now) {
        set({
          history: mergeHistory(
            state.history,
            [bet],
          ),
        });

        if (
          bet.game === "CRASH" &&
          bet.payout > bet.stake
        ) {
          if (state.selectedGame === "CRASH") {
            sound.cashout();

            get().pulse("#46F2AD", 950);
          }
        }

        return;
      }

      const jobs = [
        ...state.jobs,
        job,
      ];

      if (state.player) {
        persistPresentations(
          state.player.id,
          jobs,
        );
      }

      set({
        jobs,

        displayedBalance:
          state.player
            ? presentationBalance(
                state.player,
                jobs,
              )
            : state.displayedBalance,

        history: visibleHistory(
          state.history,
          jobs,
        ),

        feed:
          state.player
            ? visibleFeed(
                state.rawFeed,
                jobs,
                state.player.id,
              )
            : state.feed,
      });
    },

    receiveFeed: (bet) => {
      const state = get();

      const rawFeed = [
        bet,
        ...state.rawFeed.filter(
          (entry) => entry.id !== bet.id,
        ),
      ].slice(0, 60);

      set({
        rawFeed,

        feed: visibleFeed(
          rawFeed,
          state.jobs,
          state.player?.id ?? "",
        ),
      });
    },

    receiveChat: (message) => {
      set((state) => ({
        chat: [
          ...state.chat.filter(
            (entry) =>
              entry.id !== message.id,
          ),

          message,
        ].slice(-100),
      }));
    },

    updatePresentations: (now) => {
      const state = get();

      const complete = state.jobs.filter(
        (job) => now >= job.endsAt,
      );

      if (complete.length === 0) {
        return;
      }

      const jobs = state.jobs.filter(
        (job) => now < job.endsAt,
      );

      if (state.player) {
        persistPresentations(
          state.player.id,
          jobs,
        );
      }

      set({
        jobs,

        displayedBalance:
          state.player
            ? presentationBalance(
                state.player,
                jobs,
              )
            : state.displayedBalance,

        history: visibleHistory(
          mergeHistory(
            state.history,
            complete.map((job) => job.bet),
          ),
          jobs,
        ),

        feed: visibleFeed(
          state.rawFeed,
          jobs,
          state.player?.id ?? "",
        ),
      });

      const selectedWins = complete.filter(
        (job) =>
          job.game === state.selectedGame &&
          job.bet.payout > job.bet.stake,
      );

      if (selectedWins.length > 0) {
        get().pulse("#46F2AD", 1100);
        sound.win();
      }
    },

    selectGame: (selectedGame) => {
      if (get().selectedGame !== selectedGame) {
        sound.stopEngine();

        set({
          selectedGame,
          ambientPulse: null,
        });
      }
    },

    changePending: (delta) => {
      set((state) => ({
        pendingCommands: Math.max(
          0,
          state.pendingCommands + delta,
        ),
      }));
    },

    setLiveOpen: (liveOpen) => {
      set({ liveOpen });
    },

    setLiveTab: (liveTab) => {
      set({ liveTab });
    },

    openFair: (roundId) => {
      set({
        fairOpen: true,
        fairRoundId: roundId ?? null,
      });
    },

    closeFair: () => {
      set({
        fairOpen: false,
        fairRoundId: null,
      });
    },

    notify: (message, kind = "info") => {
      const id = crypto.randomUUID();

      set((state) => ({
        notifications: [
          ...state.notifications,
          {
            id,
            message,
            kind,
          },
        ].slice(-5),
      }));

      window.setTimeout(() => {
        get().dismissNotification(id);
      }, 4800);
    },

    dismissNotification: (id) => {
      set((state) => ({
        notifications:
          state.notifications.filter(
            (entry) => entry.id !== id,
          ),
      }));
    },

    pulse: (color, duration = 950) => {
      set({
        ambientPulse: {
          color,
          duration,
          createdAt: serverClock.now(),
        },
      });
    },
  }),
);

export function hasActivePresentation(
  game: Game,
): boolean {
  return useOrbit
    .getState()
    .jobs.some(
      (job) => job.game === game,
    );
}

export function spendableBalance(): number {
  const state = useOrbit.getState();

  return Math.min(
    state.displayedBalance,
    state.player?.balance ?? 0,
  );
}
