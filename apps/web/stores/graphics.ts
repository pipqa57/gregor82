"use client";

import { create } from "zustand";

import {
  detectGraphicsQuality,
  type GraphicsQuality,
} from "@/lib/graphics/quality";

interface GraphicsState {
  quality: GraphicsQuality;

  initialized: boolean;

  initialize: () => void;

  setQuality: (
    quality: GraphicsQuality,
  ) => void;

  decreaseQuality: () => void;
}

export const useGraphics = create<GraphicsState>(
  (set, get) => ({
    quality: "MEDIUM",

    initialized: false,

    initialize: () => {
      if (get().initialized) {
        return;
      }

      set({
        quality: detectGraphicsQuality(),
        initialized: true,
      });
    },

    setQuality: (quality) => {
      set({ quality });
    },

    decreaseQuality: () => {
      const current = get().quality;

      if (current === "HIGH") {
        set({ quality: "MEDIUM" });
      } else if (current === "MEDIUM") {
        set({ quality: "LOW" });
      }
    },
  }),
);
