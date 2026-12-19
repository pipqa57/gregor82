"use client";

import {
  connectRealtime,
  disconnectRealtime,
  refreshRealtime,
} from "./realtime";

import { serverClock } from "./clock";

import { useOrbit } from "@/stores/orbit";

import { usePreferences } from "@/stores/preferences";

import { sound } from "@/lib/audio/SoundEngine";

let consumers = 0;

let shutdownTimer:
  ReturnType<typeof setTimeout> | null = null;

let stopRuntime: (() => void) | null = null;

function startRuntime() {
  let disposed = false;

  void usePreferences.persist.rehydrate();

  function configureAudio() {
    const preferences = usePreferences.getState();

    sound.configure(
      preferences.soundEnabled,

      preferences.volume,
    );
  }

  configureAudio();

  const unsubscribe =
    usePreferences.subscribe(configureAudio);

  const unlock = () => {
    void sound.unlock().catch(() => {
      // Браузер повторно запросит пользовательское действие.
    });
  };

  const visibility = () => {
    if (document.visibilityState === "visible") {
      refreshRealtime();

      useOrbit.getState().updatePresentations(
        serverClock.now(),
      );
    }
  };

  window.addEventListener(
    "pointerdown",

    unlock,

    { passive: true },
  );

  window.addEventListener(
    "keydown",

    unlock,
  );

  document.addEventListener(
    "visibilitychange",

    visibility,
  );

  const interval = window.setInterval(() => {
    useOrbit.getState().updatePresentations(
      serverClock.now(),
    );
  }, 32);

  void Promise.resolve(
    connectRealtime(),
  ).catch((error: unknown) => {
    if (disposed) return;

    useOrbit.getState().notify(
      error instanceof Error
        ? error.message
        : "Не удалось подключиться к серверу",

      "error",
    );
  });

  return () => {
    disposed = true;

    window.clearInterval(interval);

    unsubscribe();

    window.removeEventListener(
      "pointerdown",

      unlock,
    );

    window.removeEventListener(
      "keydown",

      unlock,
    );

    document.removeEventListener(
      "visibilitychange",

      visibility,
    );

    disconnectRealtime();

    sound.stopEngine();
  };
}

export function acquireOrbitRuntime() {
  if (shutdownTimer !== null) {
    clearTimeout(shutdownTimer);

    shutdownTimer = null;
  }

  consumers++;

  if (!stopRuntime) {
    stopRuntime = startRuntime();
  }

  let released = false;

  return () => {
    if (released) return;

    released = true;

    consumers = Math.max(0, consumers - 1);

    if (consumers > 0) return;

    shutdownTimer = setTimeout(() => {
      if (consumers !== 0) return;

      stopRuntime?.();

      stopRuntime = null;

      shutdownTimer = null;
    }, 250);
  };
}
