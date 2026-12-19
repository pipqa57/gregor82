"use client";

import { useEffect } from "react";

import { useOrbit } from "@/stores/orbit";

import { usePreferences } from "@/stores/preferences";

import { sound } from "@/lib/audio/SoundEngine";

import {
  visualCrashX100,

  serverClock,
} from "@/lib/network/clock";

import { crashDurationMs } from "@orbit/shared";

export function CrashAudioRuntime() {
  useEffect(() => {
    let engineActive = false;

    let explodedRound: string | null = null;

    function update() {
      const crash = useOrbit.getState().crash;

      const enabled =
        usePreferences.getState().soundEnabled;

      const visible =
        document.visibilityState === "visible";

      if (!crash || !enabled || !visible) {
        if (engineActive) {
          sound.stopEngine();

          engineActive = false;
        }

        return;
      }

      if (crash.phase === "FLYING") {
        if (!engineActive) {
          sound.startEngine();

          engineActive = true;
        }

        const multiplier =
          visualCrashX100(
            crash,

            serverClock.now(),
          ) / 100;

        sound.updateEngine(multiplier);

        return;
      }

      if (engineActive) {
        sound.stopEngine();

        engineActive = false;
      }

      if (
        crash.phase === "CRASHED" &&
        explodedRound !== crash.roundId
      ) {
        explodedRound = crash.roundId;

        const explosionAt =
          crash.startsAt +
          crashDurationMs(
            crash.multiplierX100,
          );

        const age =
          serverClock.now() - explosionAt;

        if (age >= -50 && age < 250) {
          sound.explosion();
        }
      }
    }

    update();

    const interval = window.setInterval(
      update,

      40,
    );

    document.addEventListener(
      "visibilitychange",

      update,
    );

    return () => {
      window.clearInterval(interval);

      document.removeEventListener(
        "visibilitychange",

        update,
      );

      sound.stopEngine();
    };
  }, []);

  return null;
}
