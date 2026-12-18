"use client";

import {
  motion,
} from "framer-motion";

import {
  formatMultiplier,
  type Game,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

interface RoundHistoryProps {
  game: Game;
}

function multiplierColor(
  multiplier: number,
): string {
  if (multiplier >= 10) {
    return "#FFD28A";
  }

  if (multiplier >= 3) {
    return "#AC8AFF";
  }

  if (multiplier >= 2) {
    return "#55E8FF";
  }

  if (multiplier >= 1) {
    return "#46F2AD";
  }

  return "#FF738A";
}

export function RoundHistory({
  game,
}: RoundHistoryProps) {
  const crashHistory = useOrbit(
    (state) => state.crash?.history,
  );

  const history = useOrbit(
    (state) => state.history,
  );

  const openFair = useOrbit(
    (state) => state.openFair,
  );

  const entries =
    game === "CRASH"
      ? (crashHistory ?? []).map(
          (entry) => ({
            id: entry.roundId,
            roundId: entry.roundId,

            label:
              (entry.crashX100 / 100)
                .toFixed(2) + "×",

            value: entry.crashX100 / 100,
          }),
        )
      : history
          .filter((bet) => bet.game === game)
          .slice(0, 20)
          .map((bet) => ({
            id: bet.id,

            roundId: bet.roundId,

            label: formatMultiplier(
              bet.multiplier,
            ),

            value:
              bet.multiplier / 10000,
          }));

  return (
    <div
      className={
        "hide-scrollbar flex min-h-9 " +
        "items-center gap-2 overflow-x-auto"
      }
    >
      {entries.length === 0 && (
        <span className="text-xs text-white/30">
          Завершённых раундов пока нет
        </span>
      )}

      {entries.map((entry) => {
        const color = multiplierColor(
          entry.value,
        );

        return (
          <motion.button
            key={entry.id}
            type="button"
            initial={{
              opacity: 0,
              scale: 0.8,
            }}
            animate={{
              opacity: 1,
              scale: 1,
            }}
            whileTap={{
              scale: 0.9,
            }}
            title="Проверить раунд"
            onClick={() => {
              openFair(entry.roundId);
            }}
            className={
              "numeric shrink-0 rounded-xl border " +
              "px-3 py-1.5 text-xs font-medium"
            }
            style={{
              color,

              backgroundColor:
                `${color}0B`,

              borderColor:
                `${color}1F`,

              boxShadow:
                entry.value >= 3
                  ? `0 0 18px ${color}12`
                  : undefined,
            }}
          >
            {entry.label}
          </motion.button>
        );
      })}
    </div>
  );
}
