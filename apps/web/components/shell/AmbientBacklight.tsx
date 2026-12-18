"use client";

import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";

import { GAME_META } from "@/lib/games";

import { useOrbit } from "@/stores/orbit";

import {
  usePreferences,
} from "@/stores/preferences";

export function AmbientBacklight() {
  const game = useOrbit(
    (state) => state.selectedGame,
  );

  const crashPhase = useOrbit(
    (state) => state.crash?.phase,
  );

  const pulse = useOrbit(
    (state) => state.ambientPulse,
  );

  const reducedEffects = usePreferences(
    (state) => state.reducedEffects,
  );

  const reduced = useReducedMotion();

  const animateAmbient =
    !reduced && !reducedEffects;

  let color = game
    ? GAME_META[game].color
    : "#656EFF";

  let secondary = game
    ? GAME_META[game].secondary
    : "#38267F";

  if (game === "CRASH") {
    if (crashPhase === "WAITING") {
      color = "#5865FF";
      secondary = "#482C9E";
    }

    if (crashPhase === "FLYING") {
      color = "#27DFFF";
      secondary = "#4C46FF";
    }

    if (crashPhase === "CRASHED") {
      color = "#DC3156";
      secondary = "#6C1E56";
    }
  }

  return (
    <div
      aria-hidden="true"
      className={
        "pointer-events-none absolute inset-0 " +
        "overflow-hidden"
      }
    >
      <AnimatePresence>
        <motion.div
          key={`${color}:${secondary}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: animateAmbient
              ? 1.1
              : 0,
          }}
          className="absolute inset-0"
        >
          <motion.div
            className="orbit-ambient"
            style={{
              background: `radial-gradient(
                ellipse at 50% 40%,
                ${color}32,
                ${secondary}16 42%,
                transparent 75%
              )`,
            }}
            animate={
              animateAmbient
                ? {
                    x: ["-2%", "3%", "-2%"],
                    y: ["0%", "3%", "0%"],
                    scale: [1, 1.08, 1],
                  }
                : undefined
            }
            transition={{
              duration: 14,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </motion.div>
      </AnimatePresence>

      {pulse && (
        <motion.div
          key={pulse.createdAt}
          className="absolute inset-0"
          initial={{
            opacity: 0,
            scale: 0.75,
          }}
          animate={{
            opacity: [0, 0.85, 0],
            scale: [0.75, 1.1, 1.35],
          }}
          transition={{
            duration:
              animateAmbient
                ? pulse.duration / 1000
                : 0,
          }}
          style={{
            background: `radial-gradient(
              ellipse at center,
              ${pulse.color}50,
              transparent 70%
            )`,
          }}
        />
      )}
    </div>
  );
}
