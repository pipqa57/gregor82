"use client";

import { useMemo, useState } from "react";

import {
  formatCredits,
  MAX_PLINKO_BATCH,
  MAX_STAKE,
  type PlinkoRows,
  type Risk,
} from "@orbit/shared";

import {
  useOrbit,
  spendableBalance,
} from "@/stores/orbit";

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

import { PlinkoScene } from "./PlinkoScene";

export function PlinkoGame() {
  const [amount, setAmount] = useState(1000);
  const [count, setCount] = useState(1);

  const [rows, setRows] = useState<PlinkoRows>(12);
  const [risk, setRisk] = useState<Risk>("MEDIUM");

  const allJobs = useOrbit((state) => state.jobs);

  const displayed = useOrbit(
    (state) => state.displayedBalance,
  );

  const actual = useOrbit(
    (state) => state.player?.balance ?? 0,
  );

  const balance = Math.min(displayed, actual);

  const { execute, pending, online } = useGameAction();

  const jobs = useMemo(
    () => allJobs.filter((job) => job.game === "PLINKO"),
    [allJobs],
  );

  const first = jobs[0]?.bet.result;

  const effectiveRows =
    first?.game === "PLINKO" ? first.rows : rows;

  const effectiveRisk =
    first?.game === "PLINKO" ? first.risk : risk;

  const boards = useMemo(() => {
    const grouped = new Map<
      string,
      {
        rows: PlinkoRows;
        risk: Risk;
        jobs: typeof jobs;
      }
    >();

    for (const job of jobs) {
      const result = job.bet.result;

      if (result?.game !== "PLINKO") continue;

      const key = `${result.rows}:${result.risk}`;

      let board = grouped.get(key);

      if (!board) {
        board = {
          rows: result.rows,
          risk: result.risk,
          jobs: [],
        };

        grouped.set(key, board);
      }

      board.jobs.push(job);
    }

    if (grouped.size === 0) {
      grouped.set(`${rows}:${risk}`, {
        rows,
        risk,
        jobs: [],
      });
    }

    return [...grouped.values()];
  }, [jobs, rows, risk]);

  const activeBalls = jobs.reduce((sum, job) => {
    const result = job.bet.result;

    return sum + (
      result?.game === "PLINKO"
        ? result.balls.length
        : 0
    );
  }, 0);

  const cost = amount * count;

  const mayDrop =
    online &&
    !pending &&
    validStake(amount, balance) &&
    cost <= balance;

  async function drop() {
    if (
      !mayDrop ||
      cost > spendableBalance()
    ) {
      return;
    }

    await execute({
      type: "PLINKO_DROP",
      amount,
      count,
      rows: effectiveRows,
      risk: effectiveRisk,
    });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
      <div className="space-y-3">
        {boards.map((board) => (
          <div
            key={`${board.rows}:${board.risk}`}
            className="glass orbit-stage relative"
          >
            <SpatialCanvas
              camera={{
                position: [0, 0, 13],
                fov: 42,
              }}
              fallback={
                <SceneFallback
                  message={
                    activeBalls
                      ? "Шары обрабатываются. Результаты появятся в истории после завершения партии."
                      : "3D-ускорение недоступно. Запуск и история партий работают в режиме совместимости."
                  }
                />
              }
            >
              <PlinkoScene
                rows={board.rows}
                risk={board.risk}
                jobs={board.jobs}
              />
            </SpatialCanvas>

            <div className="pointer-events-none absolute left-4 top-4">
              <div className="eyebrow text-orbit-cyan">
                Quantum Cascade
              </div>

              <div className="numeric mt-1 text-xs text-white/45">
                {board.rows} рядов
              </div>
            </div>
          </div>
        ))}
      </div>

      <GameControls>
        <StakeInput
          value={amount}
          balance={balance}
          maximum={Math.min(
            MAX_STAKE,
            Math.floor(balance / count),
          )}
          onChange={setAmount}
          disabled={pending}
          label="Ставка на один шар"
        />

        <RiskControl
          value={effectiveRisk}
          onChange={setRisk}
          disabled={pending || jobs.length > 0}
        />

        <div className="space-y-2">
          <div className="eyebrow">Количество рядов</div>

          <div className="grid grid-cols-3 gap-2">
            {([8, 12, 16] as const).map((value) => (
              <Button
                key={value}
                variant={
                  effectiveRows === value
                    ? "primary"
                    : "default"
                }
                disabled={pending || jobs.length > 0}
                onClick={() => setRows(value)}
              >
                {value}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="eyebrow">
              Количество шаров
            </span>

            <span className="numeric text-orbit-cyan">
              {count}
            </span>
          </div>

          <input
            aria-label="Количество шаров"
            className="orbit-range w-full"
            type="range"
            min={1}
            max={MAX_PLINKO_BATCH}
            value={count}
            disabled={pending}
            onChange={(event) =>
              setCount(Number(event.target.value))
            }
          />

          <div className="grid grid-cols-4 gap-2">
            {[1, 4, 16, 32].map((value) => (
              <Button
                key={value}
                disabled={pending}
                variant={
                  count === value
                    ? "primary"
                    : "default"
                }
                onClick={() => setCount(value)}
              >
                {value}
              </Button>
            ))}
          </div>
        </div>

        <GameMetric
          label="Общая стоимость"
          value={`${formatCredits(cost)} DEMO`}
        />

        <GameMetric
          label="Шаров в активных партиях"
          value={activeBalls}
          color="#55e8ff"
        />

        <Button
          variant="primary"
          className="w-full py-4"
          disabled={!mayDrop}
          onClick={() => void drop()}
        >
          {pending
            ? "Отправка…"
            : `Запустить · ${count}`}
        </Button>

        <p className="text-xs leading-5 text-white/40">
          Можно запускать следующие шары до приземления
          предыдущих. Итог партии публикуется после
          завершения последнего шара.
        </p>
      </GameControls>
    </div>
  );
}
