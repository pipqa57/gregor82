"use client";

import {
  LayoutGrid,
} from "lucide-react";

import {
  motion,
} from "framer-motion";

import type { Game } from "@orbit/shared";

import { GAME_LIST } from "@/lib/games";

import { sound } from "@/lib/audio/SoundEngine";

import { useOrbit } from "@/stores/orbit";

export function GameDock() {
  const selected = useOrbit(
    (state) => state.selectedGame,
  );

  const selectGame = useOrbit(
    (state) => state.selectGame,
  );

  const jobs = useOrbit(
    (state) => state.jobs,
  );

  const activeMines = useOrbit(
    (state) => state.player?.mines !== null &&
      Boolean(state.player?.mines),
  );

  const items = [
    {
      id: null as Game | null,

      title: "Лобби",

      icon: LayoutGrid,

      color: "#E4E8F5",
    },

    ...GAME_LIST,
  ];

  return (
    <nav
      aria-label="Игры"
      className={
        "glass hide-scrollbar relative z-20 " +
        "flex gap-2 overflow-x-auto p-2 " +
        "lg:sticky lg:top-5 lg:flex-col " +
        "lg:items-center lg:self-start lg:p-3"
      }
    >
      {items.map((item) => {
        const Icon = item.icon;

        const active =
          selected === item.id;

        const inProgress =
          item.id !== null &&
          (
            jobs.some(
              (job) =>
                job.game === item.id,
            ) ||
            (
              item.id === "MINES" &&
              activeMines
            )
          );

        return (
          <motion.button
            key={item.id ?? "LOBBY"}
            type="button"
            title={item.title}
            aria-label={item.title}
            aria-pressed={active}
            whileHover={{
              scale: 1.07,
            }}
            whileTap={{
              scale: 0.93,
            }}
            transition={{
              type: "spring",
              stiffness: 420,
              damping: 26,
            }}
            onClick={() => {
              sound.click();

              selectGame(item.id);
            }}
            className={
              "relative grid h-12 w-12 shrink-0 " +
              "place-items-center rounded-2xl " +
              "lg:h-[54px] lg:w-[54px]"
            }
            style={{
              color: active
                ? item.color
                : "#77819B",
            }}
          >
            {active && (
              <motion.span
                layoutId="orbit-dock-selection"
                className={
                  "absolute inset-0 rounded-2xl border"
                }
                style={{
                  backgroundColor:
                    `${item.color}10`,

                  borderColor:
                    `${item.color}24`,

                  boxShadow:
                    `0 0 24px ${item.color}10`,
                }}
                transition={{
                  type: "spring",
                  stiffness: 340,
                  damping: 30,
                }}
              />
            )}

            <Icon
              size={23}
              strokeWidth={1.65}
              className="relative z-10"
            />

            {inProgress && (
              <span
                className={
                  "absolute right-2 top-2 " +
                  "h-1.5 w-1.5 rounded-full"
                }
                style={{
                  backgroundColor:
                    item.color,

                  boxShadow:
                    `0 0 8px ${item.color}`,
                }}
              />
            )}
          </motion.button>
        );
      })}
    </nav>
  );
}
