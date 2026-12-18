"use client";

import {
  useMemo,
  useState,
  type CSSProperties,
} from "react";

import {
  RED_NUMBERS,

  formatCredits,

  rouletteCoverage,

  rouletteKey,

  validSplit,

  type RouletteChoice,

  type RoulettePosition,
} from "@orbit/shared";

import { sound } from "@/lib/audio/SoundEngine";

interface Props {
  positions: RoulettePosition[];

  disabled: boolean;

  onPlace: (choice: RouletteChoice) => void;

  onRemove: (choice: RouletteChoice) => void;
}

function chipColor(amount: number): string {
  if (amount >= 50000) {
    return "#FFD28A";
  }

  if (amount >= 10000) {
    return "#B797FF";
  }

  if (amount >= 2500) {
    return "#44EFAE";
  }

  if (amount >= 500) {
    return "#55E8FF";
  }

  return "#FF7287";
}

function TableChip({
  amount,
  small = false,
}: {
  amount: number;

  small?: boolean;
}) {
  const color = chipColor(amount);

  const label =
    amount >= 100000
      ? `${amount / 100000}k`
      : String(amount / 100);

  return (
    <span
      title={`${formatCredits(amount)} DEMO`}
      className={[
        "numeric pointer-events-none absolute",
        "left-1/2 top-1/2 z-20 grid",
        "-translate-x-1/2 -translate-y-1/2",
        "place-items-center rounded-full",
        "font-semibold text-white",

        small
          ? "h-[24px] w-[24px] text-[8px]"
          : "h-[30px] w-[30px] text-[9px]",
      ].join(" ")}
      style={{
        background: `repeating-conic-gradient(
          ${color} 0deg 14deg,
          #EEEAF0 14deg 24deg,
          ${color} 24deg 45deg
        )`,

        boxShadow:
          `0 3px 0 ${color}70, 0 5px 12px #0009`,
      }}
    >
      <span
        className={
          "grid h-[76%] w-[76%] place-items-center " +
          "rounded-full bg-[#111725]"
        }
      >
        {label}
      </span>
    </span>
  );
}

export function RouletteTable({
  positions,
  disabled,
  onPlace,
  onRemove,
}: Props) {
  const [hover, setHover] =
    useState<RouletteChoice | null>(null);

  const coverage = useMemo(
    () =>
      new Set(
        hover
          ? rouletteCoverage(hover)
          : [],
      ),

    [hover],
  );

  const amounts = useMemo(
    () =>
      new Map(
        positions.map((position) => [
          rouletteKey(position.choice),

          position.amount,
        ]),
      ),

    [positions],
  );

  function handlers(
    choice: RouletteChoice,
  ) {
    return {
      onPointerEnter: () => {
        setHover(choice);
      },

      onPointerLeave: () => {
        setHover(null);
      },

      onFocus: () => {
        setHover(choice);
      },

      onBlur: () => {
        setHover(null);
      },

      onClick: () => {
        if (!disabled) {
          onPlace(choice);
        }
      },

      onContextMenu: (
        event: React.MouseEvent,
      ) => {
        event.preventDefault();

        if (!disabled) {
          onRemove(choice);
        }
      },
    };
  }

  function amountFor(
    choice: RouletteChoice,
  ): number {
    return amounts.get(
      rouletteKey(choice),
    ) ?? 0;
  }

  function outside(
    choice: RouletteChoice,
    label: string,
    style?: CSSProperties,
  ) {
    const amount = amountFor(choice);

    const active =
      hover !== null &&
      rouletteKey(hover) ===
        rouletteKey(choice);

    return (
      <button
        key={rouletteKey(choice)}
        type="button"
        disabled={disabled}
        {...handlers(choice)}
        className={[
          "relative min-h-11 rounded-lg border",
          "text-xs font-medium transition-colors",

          active
            ? "border-orbit-cyan/60 bg-orbit-cyan/15 text-orbit-cyan"
            : "border-white/[0.09] bg-white/[0.035] text-white/65",
        ].join(" ")}
        style={style}
      >
        {label}

        {amount > 0 && (
          <TableChip amount={amount} />
        )}
      </button>
    );
  }

  function split(
    a: number,
    b: number,
    style: CSSProperties,
  ) {
    if (!validSplit(a, b)) {
      return null;
    }

    const choice: RouletteChoice = {
      kind: "SPLIT",

      a: Math.min(a, b),

      b: Math.max(a, b),
    };

    const amount = amountFor(choice);

    const active =
      hover !== null &&
      rouletteKey(hover) ===
        rouletteKey(choice);

    return (
      <button
        key={rouletteKey(choice)}
        type="button"
        title={`Сплит ${a} / ${b}`}
        aria-label={`Сплит ${a} и ${b}`}
        disabled={disabled}
        {...handlers(choice)}
        className={
          "group absolute z-10 grid " +
          "place-items-center rounded-md"
        }
        style={style}
      >
        {amount > 0 ? (
          <TableChip
            small
            amount={amount}
          />
        ) : (
          <span
            className={[
              "h-1.5 w-1.5 rounded-full",
              "transition-all",

              active
                ? "scale-150 bg-orbit-cyan shadow-cyan"
                : "bg-white/20 group-hover:bg-white/70",
            ].join(" ")}
          />
        )}
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">
          Европейский стол
        </span>

        <span className="text-[11px] text-white/35">
          {hover
            ? `Покрытие: ${coverage.size} из 37`
            : "Выберите число или комбинацию"}
        </span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[750px] space-y-1.5">
          <div
            className="grid gap-1.5"
            style={{
              gridTemplateColumns:
                "54px minmax(0,1fr) 62px",
            }}
          >
            <div className="relative">
              <button
                type="button"
                disabled={disabled}
                {...handlers({
                  kind: "STRAIGHT",
                  number: 0,
                })}
                className={[
                  "relative h-full w-full rounded-xl",
                  "border text-xl font-semibold",

                  coverage.has(0)
                    ? "border-orbit-cyan bg-orbit-emerald/40"
                    : "border-orbit-emerald/25 bg-orbit-emerald/15",
                ].join(" ")}
              >
                0

                {amountFor({
                  kind: "STRAIGHT",
                  number: 0,
                }) > 0 && (
                  <TableChip
                    amount={amountFor({
                      kind: "STRAIGHT",
                      number: 0,
                    })}
                  />
                )}
              </button>

              {[3, 2, 1].map(
                (number, row) =>
                  split(0, number, {
                    right: "-12px",

                    top: `${(row + 0.5) / 3 * 100}%`,

                    width: "20px",

                    height: "26px",

                    transform: "translateY(-50%)",
                  }),
              )}
            </div>

            <div
              className={
                "relative grid grid-cols-12 " +
                "grid-rows-3 gap-1"
              }
            >
              {Array.from(
                { length: 36 },
                (_, index) => {
                  const number = index + 1;

                  const row =
                    3 - ((number - 1) % 3);

                  const column =
                    Math.floor(
                      (number - 1) / 3,
                    ) + 1;

                  const choice: RouletteChoice = {
                    kind: "STRAIGHT",

                    number,
                  };

                  const amount =
                    amountFor(choice);

                  const highlighted =
                    coverage.has(number);

                  const red =
                    RED_NUMBERS.has(number);

                  return (
                    <div
                      key={number}
                      className="relative"
                      style={{
                        gridRow: row,

                        gridColumn: column,
                      }}
                    >
                      <button
                        type="button"
                        disabled={disabled}
                        {...handlers(choice)}
                        className={[
                          "numeric relative grid",
                          "h-[54px] w-full place-items-center",
                          "rounded-lg border text-sm font-medium",
                          "transition-colors",

                          highlighted
                            ? "border-orbit-cyan/80 bg-orbit-cyan/20 text-white"
                            : red
                              ? "border-[#E94E65]/20 bg-[#941C36]/60 text-[#FFD8E0]"
                              : "border-white/[0.075] bg-[#11141E] text-white/80",
                        ].join(" ")}
                      >
                        {number}

                        {amount > 0 && (
                          <TableChip
                            amount={amount}
                          />
                        )}
                      </button>

                      {number + 3 <= 36 &&
                        split(
                          number,

                          number + 3,

                          {
                            right: "-11px",

                            top: "50%",

                            width: "18px",

                            height: "26px",

                            transform:
                              "translateY(-50%)",
                          },
                        )}

                      {number % 3 !== 1 &&
                        split(
                          number,

                          number - 1,

                          {
                            bottom: "-11px",

                            left: "50%",

                            width: "26px",

                            height: "18px",

                            transform:
                              "translateX(-50%)",
                          },
                        )}
                    </div>
                  );
                },
              )}
            </div>

            <div className="grid grid-rows-3 gap-1">
              {([3, 2, 1] as const).map(
                (group) =>
                  outside(
                    {
                      kind: "COLUMN",

                      group,
                    },

                    "2 : 1",
                  ),
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pl-[60px] pr-[68px]">
            {([1, 2, 3] as const).map(
              (group) =>
                outside(
                  {
                    kind: "DOZEN",

                    group,
                  },

                  `${(group - 1) * 12 + 1} — ${group * 12}`,
                ),
            )}
          </div>

          <div className="grid grid-cols-6 gap-1.5 pl-[60px] pr-[68px]">
            {outside(
              { kind: "LOW" },
              "1 — 18",
            )}

            {outside(
              { kind: "EVEN" },
              "Чёт",
            )}

            {outside(
              { kind: "RED" },
              "Красное",

              {
                color: "#FF8196",

                backgroundColor:
                  "rgba(175,30,54,.22)",
              },
            )}

            {outside(
              { kind: "BLACK" },
              "Чёрное",
            )}

            {outside(
              { kind: "ODD" },
              "Нечёт",
            )}

            {outside(
              { kind: "HIGH" },
              "19 — 36",
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] leading-5 text-white/35">
        Точка между числами — сплит.
        Правая кнопка мыши снимает позицию.
        На мобильном используйте отмену или список ставок.
      </p>
    </div>
  );
}
