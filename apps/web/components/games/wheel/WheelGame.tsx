"use client";

import { useMemo, useState } from "react";

import {
  formatCredits,
  formatMultiplier,
  wheelSectors,
  type Risk,
  type WheelSize,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";
import { validStake } from "@/lib/money";

import { Button } from "@/components/ui/primitives";
import { StakeInput } from "@/components/ui/StakeInput";

import {
  SpatialCanvas,
} from "@/components/graphics/SpatialCanvas";

import {
  GameControls,
  GameMetric,
  RiskControl,
  SceneFallback,
} from "../shared/GameControls";

import { useGameAction } from "../shared/useGameAction";

import { WheelScene } from "./WheelScene";

export function WheelGame() {
  const [amount, setAmount] = useState(1000);

  const [size, setSize] = useState<WheelSize>(24);

  const [risk, setRisk] = useState<Risk>("MEDIUM");

  const job = useOrbit((state) =>
    state.jobs.find((item) => item.game === "WHEEL"),
  );

  const previous = useOrbit((state) =>
    state.history.find((bet) => bet.game === "WHEEL"),
  );

  const displayed = useOrbit(
    (state) => state.displayedBalance,
  );

  const actual = useOrbit(
    (state) => state.player?.balance ?? 0,
  );

  const balance = Math.min(actual, displayed);

  const { online, execute, pending } = useGameAction();

  const activeResult =
    job?.bet.result?.game === "WHEEL"
      ? job.bet.result
      : null;

  const effectiveRisk = activeResult?.risk ?? risk;

  const effectiveSize = activeResult?.size ?? size;

  const published =
    previous?.result?.game === "WHEEL"
      ? previous.result
      : null;

  const matchingResult =
    published &&
    published.risk === effectiveRisk &&
    published.size === effectiveSize
      ? published
      : null;

  const distribution = useMemo(() => {
    const grouped = new Map<number, number>();

    for (
      const sector of wheelSectors(
        effectiveSize,
        effectiveRisk,
      )
    ) {
      grouped.set(
        sector.multiplier,
        (grouped.get(sector.multiplier) ?? 0) +
          sector.tickets,
      );
    }

    return [...grouped.entries()].sort(
      ([a], [b]) => a - b,
    );
  }, [effectiveSize, effectiveRisk]);

  const locked = pending || Boolean(job);

  async function spin() {
    if (
      locked ||
      !online ||
      !validStake(amount, balance)
    ) {
      return;
    }

    await execute({
      type: "WHEEL_SPIN",
      amount,
      size,
      risk,
    });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
      <div className="glass orbit-stage relative">
        <SpatialCanvas
          camera={{
            position: [0, 0, 13],
            fov: 43,
          }}
          fallback={
            <SceneFallback
              message={
                job
                  ? "Барабан вращается. Результат появится после остановки."
                  : matchingResult && previous
                    ? `Последний результат: ${
                        formatMultiplier(
                          matchingResult.multiplier,
                        )
                      } · ${
                        formatCredits(previous.payout)
                      } DEMO`
                    : "Трёхмерный режим недоступен. Серверная игра и проверка результата работают."
              }
            />
          }
        >
          <WheelScene
            key={`${effectiveSize}:${effectiveRisk}`}
            size={effectiveSize}
            risk={effectiveRisk}
            job={job}
            lastSector={matchingResult?.sector ?? null}
          />
        </SpatialCanvas>

        <div className="pointer-events-none absolute left-4 top-4">
          <div className="eyebrow text-orbit-violet">
            Cyber Reactor
          </div>

          <div className="numeric mt-1 text-xs text-white/50">
            {effectiveSize} секторов
          </div>
        </div>

        {!job && matchingResult && previous && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
            <div className="glass-raised px-6 py-3 text-center">
              <div
                className="numeric text-2xl font-bold"
                style={{
                  color:
                    previous.payout > previous.stake
                      ? "#46f2ad"
                      : "#ffffff",
                }}
              >
                {formatMultiplier(matchingResult.multiplier)}
              </div>

              <div className="numeric text-xs text-white/55">
                {formatCredits(previous.payout)} DEMO
              </div>
            </div>
          </div>
        )}
      </div>

      <GameControls>
        <StakeInput
          value={amount}
          balance={balance}
          onChange={setAmount}
          disabled={locked}
          label="Ставка"
        />

        <RiskControl
          value={effectiveRisk}
          onChange={setRisk}
          disabled={locked}
        />

        <div className="space-y-2">
          <div className="eyebrow">
            Конфигурация барабана
          </div>

          <div className="grid grid-cols-2 gap-2">
            {([24, 32] as const).map((value) => (
              <Button
                key={value}
                variant={
                  effectiveSize === value
                    ? "primary"
                    : "default"
                }
                disabled={locked}
                onClick={() => setSize(value)}
              >
                {value} сектора
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="eyebrow">
            Вероятности
          </div>

          {distribution.map(([multiplier, tickets]) => (
            <div
              key={multiplier}
              className="flex items-center justify-between rounded-xl bg-white/[0.035] px-3 py-2"
            >
              <span className="numeric">
                {formatMultiplier(multiplier)}
              </span>

              <span className="numeric text-sm text-white/55">
                {(tickets / 100).toFixed(2)}%
              </span>
            </div>
          ))}
        </div>

        <GameMetric
          label="Стоимость вращения"
          value={`${formatCredits(amount)} DEMO`}
        />

        <Button
          variant="primary"
          className="w-full py-4"
          disabled={
            locked ||
            !online ||
            !validStake(amount, balance)
          }
          onClick={() => void spin()}
        >
          {job
            ? "Вращение…"
            : pending
              ? "Отправка…"
              : "Запустить реактор"}
        </Button>

        <p className="text-xs leading-5 text-white/40">
          Угловые размеры секторов соответствуют
          серверным вероятностям. Коэффициент включает
          исходную ставку.
        </p>
      </GameControls>
    </div>
  );
}
