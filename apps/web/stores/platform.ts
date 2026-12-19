"use client";

import { create } from "zustand";

import type {
  PlatformOverview,
  PlatformProfile,
} from "@orbit/shared";

interface PlatformState {
  profile: PlatformProfile | null;

  overview: PlatformOverview | null;

  navigationOpen: boolean;

  faucetOpen: boolean;

  setProfile: (
    profile: PlatformProfile | null,
  ) => void;

  setOverview: (
    overview: PlatformOverview,
  ) => void;

  setNavigationOpen: (
    value: boolean,
  ) => void;

  setFaucetOpen: (
    value: boolean,
  ) => void;

  reset: () => void;
}

export const usePlatform =
  create<PlatformState>((set) => ({
    profile: null,

    overview: null,

    navigationOpen: false,

    faucetOpen: false,

    setProfile: (profile) => {
      set({ profile });
    },

    setOverview: (overview) => {
      set({ overview });
    },

    setNavigationOpen: (navigationOpen) => {
      set({ navigationOpen });
    },

    setFaucetOpen: (faucetOpen) => {
      set({ faucetOpen });
    },

    reset: () => {
      set({
        profile: null,

        overview: null,

        navigationOpen: false,

        faucetOpen: false,
      });
    },
  }));
