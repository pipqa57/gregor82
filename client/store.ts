"use client";

import { create } from "zustand";

import {
  io,
  type Socket
} from "socket.io-client";

import type {
  Action,
  Game,
  Player,
  CrashState,
  ClientEvents,
  ServerEvents,
  ChatMessage,
  LiveBet,
  FairProof
} from "@/shared/contracts";

import { audio } from "./audio";

import {
  beginPresentation,
  type Presentation
} from "./presentation";

type GameSocket = Socket<ServerEvents, ClientEvents>;

interface Store {
  socket: GameSocket | null;

  connected: boolean;
  busy: boolean;
  error: string;

  game: Game;

  player: Player | null;
  crash: CrashState | null;

  chat: ChatMessage[];
  feed: LiveBet[];

  sound: boolean;

  presentation: Presentation | null;

  finishPresentation: (
    betId: string
  ) => void;

  connect: () => () => void;
  choose: (game: Game) => void;
  toggleSound: () => Promise<void>;

  action: (action: Action) => Promise<boolean>;
  verify: (id: string) => Promise<FairProof>;

  send: (text: string) => void;
  clearError: () => void;
}

function token() {
  const key = "neon-orbit-token";

  let value = localStorage.getItem(key);

  if (!value || !/^[a-f0-9]{64}$/.test(value)) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));

    value = [...bytes]
      .map(v => v.toString(16).padStart(2, "0"))
      .join("");

    localStorage.setItem(key, value);
  }

  return value;
}

function remember(key: string, commitment: string) {
  try {
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, commitment);
    }
  } catch {
    // Без хранилища проверка возможна по скопированному хэшу.
  }
}

export const useCasino = create<Store>((set, get) => ({
  socket: null,

  connected: false,
  busy: false,
  error: "",

  game: "CRASH",

  player: null,
  crash: null,

  chat: [],
  feed: [],

  sound: false,

  presentation: null,

  finishPresentation(betId) {
    const active = get().presentation;

    if (!active || active.bet.id !== betId) {
      return;
    }

    set({
      player: active.authoritative,
      presentation: null
    });

    if (active.bet.payout > 0) {
      const item = {
        userId: active.authoritative.id,
        betId: active.bet.id,

        name: active.authoritative.name,
        game: active.bet.game,

        amount: active.bet.amount,
        payout: active.bet.payout,
        multiplier: active.bet.multiplier
      };

      set(state => ({
        feed: [
          item,
          ...state.feed.filter(
            existing => existing.betId !== item.betId
          )
        ].slice(0, 35)
      }));

      audio.win();
    }
  },

  connect() {
    const socket: GameSocket = io({
      auth: { token: token() },
      reconnection: true,
      reconnectionDelay: 500
    });

    set({ socket });

    socket.on("connect", () => {
      set({ connected: true, error: "" });
      socket.emit("player:sync");
    });

    socket.on("disconnect", () => {
      audio.stopRocket();

      const presentation = get().presentation;

      set({
        connected: false,
        busy: false,

        player: presentation
          ? presentation.authoritative
          : get().player,

        presentation: null
      });
    });

    socket.on("connect_error", error => {
      set({ error: error.message });
    });

    socket.on("player:state", incoming => {
      const current = get();

      const previous = current.player;

      remember(
        `fair:${incoming.id}:${incoming.nonce}`,
        incoming.commitment
      );

      if (!previous) {
        set({ player: incoming });
        return;
      }

      if (current.presentation) {
        const presentation = current.presentation;

        const displayed = {
          ...incoming,

          balance: Math.max(
            0,
            incoming.balance - presentation.bet.payout
          ),

          history: incoming.history.filter(
            item => item.id !== presentation.bet.id
          )
        };

        set({
          presentation: {
            ...presentation,
            authoritative: incoming,
            displayed
          },

          player: displayed
        });

        return;
      }

      const presentation = beginPresentation(
        previous,
        incoming
      );

      if (
        presentation &&
        presentation.bet.game === current.game
      ) {
        set({
          player: presentation.displayed,
          presentation
        });

        return;
      }

      set({ player: incoming });

      const last = incoming.history[0];

      if (
        last &&
        previous.history[0]?.id !== last.id &&
        last.status === "WON"
      ) {
        audio.win();
      }
    });

    socket.on("crash:tick", crash => {
      if (
        crash.phase === "WAITING" &&
        get().crash?.roundId !== crash.roundId
      ) {
        remember(
          `fair:crash:${crash.roundId}`,
          crash.commitment
        );
      }

      if (
        get().game === "CRASH" &&
        crash.phase === "FLYING"
      ) {
        audio.rocket(
          Math.log(crash.multiplier / 100 + 1)
        );
      } else {
        audio.stopRocket();
      }

      set({ crash });
    });

    socket.on("crash:boom", () => {
      if (get().game === "CRASH") {
        audio.explosion();
      }
    });

    socket.on("roulette:spin", () => {
      audio.roulette();
    });

    socket.on("chat:history", chat => set({ chat }));

    socket.on("chat:message", item => {
      set(state => ({
        chat: [...state.chat, item].slice(-60)
      }));
    });

    socket.on("live:bet", item => {
      if (
        item.userId === get().player?.id &&
        item.game !== "CRASH"
      ) {
        return;
      }

      set(state => ({
        feed: [item, ...state.feed].slice(0, 35)
      }));
    });

    socket.on("server:error", error => set({ error }));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      audio.stopRocket();

      set({
        socket: null,
        connected: false
      });
    };
  },

  choose(game) {
    const presentation = get().presentation;

    if (presentation) {
      get().finishPresentation(
        presentation.bet.id
      );
    }

    audio.click();
    audio.stopRocket();

    set({ game, error: "" });
  },

  async toggleSound() {
    const sound = !get().sound;

    try {
      await audio.enable(sound);
      set({ sound });
    } catch {
      set({ error: "Браузер не разрешил воспроизведение" });
    }
  },

  action(action) {
    const {
      socket,
      busy,
      connected,
      presentation
    } = get();

    if (
      !socket ||
      busy ||
      !connected ||
      (
        presentation &&
        action.type !== "cashout"
      )
    ) {
      return Promise.resolve(false);
    }

    set({ busy: true, error: "" });

    audio.click();

    return new Promise(resolve => {
      let finished = false;

      const timer = window.setTimeout(() => {
        finished = true;

        set({
          busy: false,
          error: "Истекло время ожидания. Обновляем состояние."
        });

        if (socket.connected) socket.emit("player:sync");

        resolve(false);
      }, 8000);

      socket.emit("bet:place", action, reply => {
        if (finished) return;

        clearTimeout(timer);

        if (reply.ok) {
          set({
            busy: false
          });

          resolve(true);
        } else {
          set({
            busy: false,
            error: reply.error
          });

          socket.emit("player:sync");

          resolve(false);
        }
      });
    });
  },

  verify(id) {
    const socket = get().socket;

    if (!socket?.connected) {
      return Promise.reject(new Error("Нет соединения"));
    }

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error("Сервер не ответил"));
      }, 8000);

      socket.emit("fair:verify", id, reply => {
        clearTimeout(timeout);

        if (reply.ok) {
          resolve(reply.data);
        } else {
          reject(new Error(reply.error));
        }
      });
    });
  },

  send(text) {
    const socket = get().socket;

    if (socket?.connected) {
      socket.emit("chat:send", text);
    }
  },

  clearError() {
    set({ error: "" });
  }
}));
