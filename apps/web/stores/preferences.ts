import { create } from "zustand";

import {
  persist,
  createJSONStorage,
} from "zustand/middleware";

interface Preferences {
  soundEnabled: boolean;

  volume: number;

  reducedEffects: boolean;

  setSoundEnabled: (enabled: boolean) => void;

  setVolume: (volume: number) => void;

  setReducedEffects: (enabled: boolean) => void;
}

export const usePreferences =
  create<Preferences>()(
    persist(
      (set) => ({
        soundEnabled: true,

        volume: 0.35,

        reducedEffects: false,

        setSoundEnabled: (soundEnabled) => {
          set({ soundEnabled });
        },

        setVolume: (volume) => {
          set({
            volume: Math.max(
              0,
              Math.min(1, volume),
            ),
          });
        },

        setReducedEffects: (reducedEffects) => {
          set({ reducedEffects });
        },
      }),

      {
        name: "orbit:v3:preferences",

        storage: createJSONStorage(
          () => localStorage,
        ),

        skipHydration: true,
      },
    ),
  );
