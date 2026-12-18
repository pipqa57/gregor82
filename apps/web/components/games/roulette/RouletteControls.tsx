"use client";

import {
  useRef,
  useState,
} from "react";

import {
  motion,
} from "framer-motion";

import {
  RotateCcw,
  Trash2,
  Undo2,
  X,
  Disc3,
} from "lucide-react";

import {
  MAX_STAKE,
  MAX_ROULETTE_POSITIONS,

  formatCredits,

  rouletteKey,

  validateRoulettePositions,

  type RouletteChoice,
  type RoulettePosition,
} from "@orbit/shared";

import {
  useOrbit,
  spendableBalance,
} from "@/stores/orbit";

import {
  sendPersonal,
} from "@/lib/network/realtime";

import {
  sound,
} from "@/lib/audio/SoundEngine";

import {
  Button,
  GlassPanel,
} from "@/components/ui/primitives";

import { RouletteTable } from "./RouletteTable";

const CHIPS = [
  {
    amount: 10,

    color: "#F1F3F9",
  },

  {
    amount: 100,

    color: "#FF6780",
  },

  {
    amount: 500,

    color: "#55E8FF",
  },

  {
    amount: 2500,

    color: "#46F2AD",
  },

  {
    amount: 10000,

    color: "#AC8AFF",
  },

  {
    amount: 50000,

    color: "#FFD28A",
  },
];

function choiceLabel(
  choice: RouletteChoice,
): string {
  switch (choice.kind) {
    case "STRAIGHT":
      return `Число ${choice.number}`;

    case "SPLIT":
      return `Сплит ${choice.a}/${choice.b}`;

    case "RED":
      return "Красное";

    case "BLACK":
      return "Чёрное";

    case "EVEN":
      return "Чёт";

    case "ODD":
      return "Нечёт";

    case "LOW":
      return "1–18";

    case "HIGH":
      return "19–36";

    case "DOZEN":
      return `Дюжина ${choice.group}`;

    case "COLUMN":
      return `Колонка ${choice.group}`;
  }
}

export function RouletteControls({
  spinning,
}: {
  spinning: boolean;
}) {
  const balance = useOrbit(
    (state) => state.displayedBalance,
  );

  const online = useOrbit(
    (state) =>
      state.connection === "ONLINE",
  );

  const [chip, setChip] =
    useState(100);

  const [positions, setPositions] =
    useState<RoulettePosition[]>([]);

  const [undoStack, setUndoStack] =
    useState<RoulettePosition[][]>([]);

  const [previous, setPrevious] =
    useState<RoulettePosition[]>([]);

  const [pending, setPending] =
    useState(false);

  const lock = useRef(false);

  const disabled =
    spinning ||
    pending ||
    !online;

  const total = positions.reduce(
    (sum, position) =>
      sum + position.amount,

    0,
  );

  function commit(
    next: RoulettePosition[],
  ) {
    if (disabled) {
      return;
    }

    const cost = next.reduce(
      (sum, position) =>
        sum + position.amount,

      0,
    );

    if (cost > balance) {
      useOrbit.getState().notify(
        "Недостаточно DEMO-кредитов",

        "error",
      );

      return;
    }

    if (cost > MAX_STAKE) {
      useOrbit.getState().notify(
        `Максимальная общая ставка: ${formatCredits(MAX_STAKE)}`,

        "error",
      );

      return;
    }

    if (
      next.length >
      MAX_ROULETTE_POSITIONS
    ) {
      useOrbit.getState().notify(
        "Превышено количество позиций",

        "error",
      );

      return;
    }

    setUndoStack(
      (stack) =>
        [
          ...stack,
          positions,
        ].slice(-100),
    );

    setPositions(next);

    sound.chip();
  }

  function place(
    choice: RouletteChoice,
  ) {
    const key = rouletteKey(choice);

    const existing = positions.find(
      (position) =>
        rouletteKey(
          position.choice,
        ) === key,
    );

    const next = existing
      ? positions.map((position) => {
          if (
            rouletteKey(
              position.choice,
            ) !== key
          ) {
            return position;
          }

          return {
            ...position,

            amount:
              position.amount + chip,
          };
        })
      : [
          ...positions,

          {
            choice,

            amount: chip,
          },
        ];

    commit(next);
  }

  function remove(
    choice: RouletteChoice,
  ) {
    const key = rouletteKey(choice);

    commit(
      positions.filter(
        (position) =>
          rouletteKey(
            position.choice,
          ) !== key,
      ),
    );
  }

  function undo() {
    if (
      disabled ||
      undoStack.length === 0
    ) {
      return;
    }

    const last =
      undoStack[undoStack.length - 1];

    setPositions(last);

    setUndoStack(
      undoStack.slice(0, -1),
    );

    sound.chip();
  }

  async function spin() {
    if (
      lock.current ||
      disabled ||
      positions.length === 0
    ) {
      return;
    }

    const current = useOrbit.getState();

    if (
      current.jobs.some(
        (job) =>
          job.game === "ROULETTE",
      )
    ) {
      return;
    }

    lock.current = true;

    setPending(true);

    try {
      const amount =
        validateRoulettePositions(
          positions,
        );

      if (amount > spendableBalance()) {
        throw new Error(
          "Недостаточно DEMO-кредитов",
        );
      }

      await sendPersonal({
        type: "ROULETTE_SPIN",

        positions,
      });

      setPrevious(positions);

      setPositions([]);

      setUndoStack([]);

      sound.chip();
    } catch (error) {
      useOrbit.getState().notify(
        error instanceof Error
          ? error.message
          : "Ставка отклонена",

        "error",
      );
    } finally {
      lock.current = false;

      setPending(false);
    }
  }

  const displayedPositions =
    spinning && previous.length > 0
      ? previous
      : positions;

  return (
    <GlassPanel className="space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="eyebrow">
            Фишки
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            {CHIPS.map((item) => {
              const active =
                chip === item.amount;

              return (
                <motion.button
                  key={item.amount}
                  type="button"
                  aria-label={`Фишка ${formatCredits(item.amount)}`}
                  aria-pressed={active}
                  disabled={disabled}
                  whileHover={{
                    y: -3,
                  }}
                  whileTap={{
                    scale: 0.9,
                  }}
                  onClick={() => {
                    setChip(item.amount);

                    sound.chip();
                  }}
                  className={
                    "relative grid h-12 w-12 " +
                    "place-items-center rounded-full " +
                    "disabled:opacity-45"
                  }
                  style={{
                    background: `repeating-conic-gradient(
                      ${item.color} 0deg 15deg,
                      #424960 15deg 24deg,
                      ${item.color} 24deg 45deg
                    )`,

                    boxShadow: active
                      ? `0 0 0 3px #0B0C13,
                         0 0 0 4px ${item.color},
                         0 0 24px ${item.color}45`
                      : `0 4px 0 ${item.color}50`,
                  }}
                >
                  <span
                    className={
                      "numeric grid h-[76%] w-[76%] " +
                      "place-items-center rounded-full " +
                      "bg-[#101521] text-[11px] " +
                      "font-semibold text-white"
                    }
                  >
                    {item.amount / 100}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            aria-label="Отменить последнее действие"
            className="!px-3"
            disabled={
              disabled ||
              undoStack.length === 0
            }
            onClick={undo}
          >
            <Undo2 size={17} />
          </Button>

          <Button
            aria-label="Очистить ставки"
            className="!px-3"
            disabled={
              disabled ||
              positions.length === 0
            }
            onClick={() => commit([])}
          >
            <Trash2 size={17} />
          </Button>

          <Button
            aria-label="Повторить ставки"
            className="!px-3"
            disabled={
              disabled ||
              previous.length === 0
            }
            onClick={() => commit(previous)}
          >
            <RotateCcw size={17} />
          </Button>
        </div>
      </div>

      <RouletteTable
        positions={displayedPositions}
        disabled={disabled}
        onPlace={place}
        onRemove={remove}
      />

      {displayedPositions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {displayedPositions.map((position) => (
            <button
              key={rouletteKey(
                position.choice,
              )}
              type="button"
              disabled={disabled}
              className={
                "flex items-center gap-2 " +
                "rounded-xl border border-white/[0.08] " +
                "bg-white/[0.035] px-3 py-2 " +
                "text-xs text-white/60"
              }
              onClick={() => {
                remove(position.choice);
              }}
            >
              {choiceLabel(position.choice)}

              <span className="numeric text-white/90">
                {formatCredits(position.amount)}
              </span>

              {!disabled && (
                <X size={12} />
              )}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
        <div>
          <div className="eyebrow">
            Общая ставка
          </div>

          <div className="numeric mt-2 text-2xl font-medium">
            {formatCredits(
              displayedPositions.reduce(
                (sum, position) =>
                  sum + position.amount,

                0,
              ),
            )}

            <span className="ml-2 text-xs text-white/35">
              DEMO
            </span>
          </div>
        </div>

        <Button
          variant="primary"
          className="min-h-14 min-w-[210px] flex-1 sm:flex-none"
          disabled={
            disabled ||
            total <= 0 ||
            total > balance
          }
          onClick={() => {
            void spin();
          }}
        >
          <Disc3
            size={19}
            className={
              spinning
                ? "animate-spin"
                : ""
            }
          />

          {pending
            ? "Подтверждение…"
            : spinning
              ? "Вращение…"
              : "Запустить рулетку"}
        </Button>
      </div>

      <p className="text-[11px] text-white/35">
        Европейская рулетка · 37 секторов ·
        Теоретический возврат 97,30% до округления.
      </p>
    </GlassPanel>
  );
}
