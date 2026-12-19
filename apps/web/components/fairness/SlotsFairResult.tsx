"use client";

import {
  formatCredits,
  formatMultiplier,
  type SlotsResult,
} from "@orbit/shared";

import {
  SLOT_NAMES,
} from "@/components/games/slots/SlotPaytable";

export function SlotsFairResult({
  result,
}: {
  result: SlotsResult;
}) {
  return (
    <section
      className="grid gap-4"
      data-testid="slots-fair-result"
    >
      <div>
        <p className="eyebrow">
          Остановки барабанов
        </p>

        <div className="mt-2 grid grid-cols-5 gap-2">
          {result.stops.map((stop, reel) => (
            <div
              key={reel}
              className="glass rounded-xl p-3 text-center"
            >
              <div className="text-xs text-white/50">
                {reel + 1}
              </div>

              <strong className="numeric text-orbit-cyan">
                {stop}
              </strong>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {[0, 1, 2].map((row) =>
          result.matrix.map((column, reel) => {
            const symbol = column[row]!;

            return (
              <div
                key={`${row}:${reel}`}
                className={
                  "rounded-xl border border-white/10 " +
                  "bg-white/5 p-2 text-center text-xs"
                }
              >
                {SLOT_NAMES[symbol]}
              </div>
            );
          }),
        )}
      </div>

      <div className="grid gap-2">
        {result.lines.map((line) => (
          <div
            key={line.line}
            className={
              "flex items-center justify-between " +
              "gap-3 text-sm"
            }
          >
            <span>
              Линия {line.line + 1} ·{" "}
              {SLOT_NAMES[line.symbol]} × {line.count}
            </span>

            <strong className="numeric">
              {formatCredits(line.payout)}
            </strong>
          </div>
        ))}
      </div>

      <div className="flex justify-between gap-3">
        <span>
          SCATTER: {result.scatter.count}
        </span>

        <strong className="numeric">
          {formatCredits(result.scatter.payout)}
        </strong>
      </div>

      <div className="flex justify-between gap-3">
        <span>Общий множитель</span>

        <strong className="numeric text-orbit-cyan">
          {formatMultiplier(result.multiplier)}
        </strong>
      </div>

      <div className="flex justify-between gap-3">
        <span>Итоговая выплата</span>

        <strong className="numeric text-orbit-emerald">
          {formatCredits(result.payout)} DEMO
        </strong>
      </div>
    </section>
  );
}
