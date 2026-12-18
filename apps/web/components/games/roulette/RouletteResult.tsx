"use client";

import {
  motion,
  AnimatePresence,
} from "framer-motion";

import {
  RED_NUMBERS,
  formatCredits,
  type BetView,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

export function RouletteResult({
  bet,
}: {
  bet: BetView | null;
}) {
  const openFair = useOrbit(
    (state) => state.openFair,
  );

  const result =
    bet?.result?.game === "ROULETTE"
      ? bet.result
      : null;

  const number = result?.number;

  const color =
    number === 0
      ? "#46F2AD"
      : number !== undefined &&
          RED_NUMBERS.has(number)
        ? "#FF526D"
        : "#CBD5EA";

  return (
    <AnimatePresence>
      {bet && result && (
        <motion.button
          key={bet.id}
          type="button"
          initial={{
            opacity: 0,
            scale: 0.88,
            y: 15,
          }}
          animate={{
            opacity: 1,
            scale: 1,
            y: 0,
          }}
          exit={{
            opacity: 0,
            scale: 0.95,
          }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 24,
          }}
          onClick={() => {
            openFair(bet.roundId);
          }}
          className={
            "glass-raised absolute bottom-5 left-5 " +
            "z-20 flex items-center gap-4 p-4 text-left"
          }
        >
          <span
            className={
              "numeric grid h-14 w-14 place-items-center " +
              "rounded-2xl border text-2xl font-semibold"
            }
            style={{
              color,

              backgroundColor:
                `${color}12`,

              borderColor:
                `${color}38`,

              boxShadow:
                `0 0 28px ${color}18`,
            }}
          >
            {result.number}
          </span>

          <span>
            <span className="eyebrow block">
              {bet.payout > bet.stake
                ? "Прибыль"
                : bet.payout === bet.stake
                  ? "Возврат ставки"
                  : "Результат"}
            </span>

            <span
              className={[
                "numeric mt-1 block text-lg font-semibold",

                bet.payout > bet.stake
                  ? "text-orbit-emerald"
                  : bet.payout < bet.stake
                    ? "text-orbit-scarlet"
                    : "text-white/70",
              ].join(" ")}
            >
              {bet.payout > bet.stake
                ? "+"
                : ""}

              {formatCredits(
                bet.payout - bet.stake,
              )}
            </span>

            <span className="mt-1 block text-[10px] text-white/35">
              Возврат {formatCredits(bet.payout)}
            </span>
          </span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
