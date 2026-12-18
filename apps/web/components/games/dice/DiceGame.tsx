"use client";

import { useState } from "react";

import {
  calculatePayout,
  diceMultiplier,
  diceWinningOutcomes,
  formatCredits,
  formatMultiplier,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

import { validStake } from "@/lib/money";

import {
  Button,
  Segmented,
} from "@/components/ui/primitives";

import { StakeInput } from "@/components/ui/StakeInput";

import {
  SpatialCanvas,
} from "@/components/graphics/SpatialCanvas";

import {
  GameControls,
  GameMetric,
  SceneFallback,
} from "../shared/GameControls";

import { useGameAction } from "../shared/useGameAction";

import { DiceScene } from "./DiceScene";
import { useDicePhysics } from "./useDicePhysics";

type Direction = "OVER" | "UNDER";

export function DiceGame() {
  const [amount, setAmount] = useState(1000);

  const [direction, setDirection] =
    useState<Direction>("OVER");

  const [threshold, setThreshold] = useState(7);

  const job = useOrbit((state) =>
    state.jobs.find((item) => item.game === "DICE"),
  );

  const previous = useOrbit((state) =>
    state.history.find((bet) => bet.game === "DICE"),
  );

  const actual = useOrbit(
    (state) => state.player?.balance ?? 0,
  );

  const displayed = useOrbit(
    (state) => state.displayedBalance,
  );

  const balance = Math.min(actual, displayed);

  const physics = useDicePhysics(job);

  const { execute, pending, online } = useGameAction();

  const activeResult =
    job?.bet.result?.game === "DICE"
      ? job.bet.result
      : null;

  const published =
    previous?.result?.game === "DICE"
      ? previous.result
      : null;

  const effectiveDirection =
    activeResult?.direction ?? direction;

  const effectiveThreshold =
    activeResult?.threshold ?? threshold;

  const outcomes = diceWinningOutcomes(
    effectiveDirection,
    effectiveThreshold,
  );

  const probability = outcomes / 36;

  const multiplier = diceMultiplier(
    effectiveDirection,
    effectiveThreshold,
  );

  const payout = calculatePayout(
    amount,
    multiplier,
  );

  const locked = Boolean(job) || pending;

  const minimum =
    direction === "OVER" ? 2 : 3;

  const maximum =
    direction === "OVER" ? 11 : 12;

  function changeDirection(next: Direction) {
    setDirection(next);

    setThreshold((current) =>
      Math.max(
        next === "OVER" ? 2 : 3,
        Math.min(
          next === "OVER" ? 11 : 12,
          current,
        ),
      ),
    );
  }

  async function roll() {
    if (
      !online ||
      locked ||
      outcomes <= 0 ||
      !validStake(amount, balance)
    ) {
      return;
    }

    await execute({
      type: "DICE_ROLL",
      amount,
      direction,
      threshold,
    });
  }

  const resultLabel =
    published && previous
      ? `${
          published.dice[0]
        } + ${
          published.dice[1]
        } = ${
          published.sum
        }`
      : null;

  const fallbackMessage = job
    ? "Бросок принят. Итог появится после завершения раунда."
    : resultLabel
      ? `Последний результат: ${resultLabel}`
      : "Трёхмерный режим недоступен. Вероятности и серверный расчёт остаются доступными.";

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
      <div className="glass orbit-stage relative">
        <SpatialCanvas
          camera={{
            position: [0, 6, 7],
            fov: 43,
          }}
          fallback={
            <SceneFallback message={fallbackMessage} />
          }
        >
          <DiceScene
            job={job}
            simulation={
              physics.status === "READY"
                ? physics.data
                : null
            }
            threshold={effectiveThreshold}
            direction={effectiveDirection}
            publishedSum={published?.sum ?? null}
            publishedDice={published?.dice ?? null}
          />
        </SpatialCanvas>

        <div className="pointer-events-none absolute left-4 top-4">
          <div className="eyebrow text-orbit-cyan">
            Crystal Dynamics
          </div>

          <div className="numeric mt-1 text-xs text-white/50">
            2 кости · 36 комбинаций
          </div>
        </div>

        {job && physics.status === "CALCULATING" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
            <div className="glass-raised px-5 py-3 text-sm text-white/65">
              Расчёт траектории…
            </div>
          </div>
        )}

        {job && physics.status === "FAILED" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center px-4">
            <div className="glass-raised max-w-sm px-5 py-3 text-center text-sm text-white/65">
              3D-симуляция недоступна.
              Серверный результат будет показан
              после завершения раунда.
            </div>
          </div>
        )}

        {!job && published && previous && (
          <div className="pointer-events-none absolute inset-x-0 top-5 flex justify-center">
            <div className="glass-raised px-6 py-3 text-center">
              <div
                className="numeric text-2xl font-bold"
                style={{
                  color:
                    previous.payout > previous.stake
                      ? "#46f2ad"
                      : "#ff7189",
                }}
              >
                {resultLabel}
              </div>

              <div className="numeric mt-1 text-xs text-white/60">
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

        <div className="space-y-2">
          <div className="eyebrow">Условие</div>

          <Segmented<Direction>
            value={effectiveDirection}
            disabled={locked}
            onChange={changeDirection}
            options={[
              {
                value: "UNDER",
                label: "Меньше",
              },

              {
                value: "OVER",
                label: "Больше",
              },
            ]}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="eyebrow">
              Порог суммы
            </span>

            <span className="numeric text-2xl font-semibold text-orbit-cyan">
              {effectiveDirection === "OVER"
                ? ">"
                : "<"}{" "}
              {effectiveThreshold}
            </span>
          </div>

          <input
            aria-label="Порог суммы костей"
            className="orbit-range w-full"
            type="range"
            min={minimum}
            max={maximum}
            step={1}
            value={effectiveThreshold}
            disabled={locked}
            onChange={(event) =>
              setThreshold(Number(event.target.value))
            }
          />

          <div className="numeric flex justify-between text-xs text-white/40">
            <span>{minimum}</span>
            <span>{maximum}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <GameMetric
            label="Вероятность"
            value={`${(probability * 100).toFixed(2)}%`}
            color="#46f2ad"
          />

          <GameMetric
            label="Коэффициент"
            value={formatMultiplier(multiplier)}
            color="#55e8ff"
          />
        </div>

        <GameMetric
          label="Выплата при выигрыше"
          value={`${formatCredits(payout)} DEMO`}
          color="#46f2ad"
        />

        <div className="rounded-2xl border border-white/[0.07] p-3">
          <div className="mb-2 flex justify-between text-xs text-white/55">
            <span>Выигрышные комбинации</span>

            <span className="numeric">
              {outcomes} / 36
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-rose-500/35">
            <div
              className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
              style={{
                width: `${probability * 100}%`,
              }}
            />
          </div>
        </div>

        <Button
          variant="primary"
          className="w-full py-4"
          disabled={
            !online ||
            locked ||
            outcomes === 0 ||
            !validStake(amount, balance)
          }
          onClick={() => void roll()}
        >
          {job
            ? "Кости в движении…"
            : pending
              ? "Отправка…"
              : "Бросить кости"}
        </Button>

        <p className="text-xs leading-5 text-white/40">
          Сумма должна быть строго больше или меньше
          указанного порога. Равенство не считается
          выигрышем.
        </p>
      </GameControls>
    </div>
  );
}
