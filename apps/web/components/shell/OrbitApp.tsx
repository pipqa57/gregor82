"use client";

import {
  useEffect,
} from "react";

import {
  AnimatePresence,
  motion,
  MotionConfig,
} from "framer-motion";

import { TopHud } from "./TopHud";

import { GameDock } from "./GameDock";

import { GameLobby } from "./GameLobby";

import { GameStage } from "./GameStage";

import {
  AmbientBacklight,
} from "./AmbientBacklight";

import {
  ConnectionStatus,
} from "./ConnectionStatus";

import {
  LivePanel,
} from "@/components/live/LivePanel";

import {
  FairInspector,
} from "@/components/fair/FairInspector";

import {
  Notifications,
} from "@/components/ui/Notifications";

import {
  connectRealtime,
  disconnectRealtime,
  refreshRealtime,
} from "@/lib/network/realtime";

import {
  serverClock,
} from "@/lib/network/clock";

import {
  sound,
} from "@/lib/audio/SoundEngine";

import { useOrbit } from "@/stores/orbit";

import {
  usePreferences,
} from "@/stores/preferences";

function Runtime() {
  useEffect(() => {
    void usePreferences.persist.rehydrate();

    void connectRealtime();

    const syncSound = () => {
      const preferences =
        usePreferences.getState();

      sound.configure(
        preferences.soundEnabled,
        preferences.volume,
      );
    };

    syncSound();

    const unsubscribe =
      usePreferences.subscribe(syncSound);

    const unlock = () => {
      void sound.unlock().catch(
        () => undefined,
      );
    };

    const visibilityChanged = () => {
      if (document.hidden) {
        sound.stopEngine();

        return;
      }

      useOrbit
        .getState()
        .updatePresentations(
          serverClock.now(),
        );

      refreshRealtime();
    };

    const online = () => {
      refreshRealtime();
    };

    document.addEventListener(
      "pointerdown",
      unlock,
      {
        passive: true,
      },
    );

    document.addEventListener(
      "keydown",
      unlock,
    );

    document.addEventListener(
      "visibilitychange",
      visibilityChanged,
    );

    window.addEventListener(
      "online",
      online,
    );

    return () => {
      unsubscribe();

      document.removeEventListener(
        "pointerdown",
        unlock,
      );

      document.removeEventListener(
        "keydown",
        unlock,
      );

      document.removeEventListener(
        "visibilitychange",
        visibilityChanged,
      );

      window.removeEventListener(
        "online",
        online,
      );

      disconnectRealtime();

      void sound.dispose();
    };
  }, []);

  return null;
}

export function OrbitApp() {
  const selectedGame = useOrbit(
    (state) => state.selectedGame,
  );

  const liveOpen = useOrbit(
    (state) => state.liveOpen,
  );

  return (
    <MotionConfig reducedMotion="user">
      <Runtime />

      <div
        className={
          "relative isolate min-h-dvh " +
          "overflow-x-clip bg-obsidian"
        }
      >
        <div
          className={
            "pointer-events-none fixed inset-0 -z-10"
          }
        >
          <AmbientBacklight />

          <div className="stage-grid absolute inset-0 opacity-40" />
        </div>

        <div
          className={
            "mx-auto flex w-full max-w-[2100px] " +
            "flex-col gap-4 p-3 sm:p-5 xl:p-6"
          }
        >
          <TopHud />

          <ConnectionStatus />

          <div
            className={[
              "grid min-w-0 items-start gap-4",
              "grid-cols-1",
              "lg:grid-cols-[auto_minmax(0,1fr)]",

              liveOpen
                ? "xl:grid-cols-[auto_minmax(0,1fr)_310px]"
                : "xl:grid-cols-[auto_minmax(0,1fr)]",
            ].join(" ")}
          >
            <GameDock />

            <main
              className={
                "relative isolate min-w-0"
              }
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedGame ?? "LOBBY"}
                  initial={{
                    opacity: 0,
                    y: 10,
                    scale: 0.992,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                  }}
                  exit={{
                    opacity: 0,
                    y: -8,
                    scale: 0.995,
                  }}
                  transition={{
                    duration: 0.23,
                    ease: [
                      0.22,
                      0.8,
                      0.25,
                      1,
                    ],
                  }}
                >
                  {selectedGame ? (
                    <GameStage
                      game={selectedGame}
                    />
                  ) : (
                    <GameLobby />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>

            <LivePanel />
          </div>
        </div>

        <FairInspector />

        <Notifications />
      </div>
    </MotionConfig>
  );
}
