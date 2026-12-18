"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  calculatePayout,
  formatCredits,
  formatMultiplier,
  mineMultiplier,
  type MinesResult,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";
import { validStake } from "@/lib/money";
import { serverClock } from "@/lib/network/clock";
import { sound } from "@/lib/audio/SoundEngine";

import { Button } from "@/components/ui/primitives";
import { StakeInput } from "@/components/ui/StakeInput";

import {
  SpatialCanvas,
} from "@/components/graphics/SpatialCanvas";

import {
  GameControls,
  GameMetric,
} from "../shared/GameControls";

import { useGameAction } from "../shared/useGameAction";

import { MinesScene } from "./MinesScene";

const EMPTY_OPENED: number[] = [];

export function MinesGame() {
  const [amount, setAmount] = useState(1000);
  const [mines, setMines] = useState(3);

  const impact = useRef(0);

  const active = useOrbit(
    (state) => state.player?.mines ?? null,
  );

  const displayed = useOrbit(
    (state) => state.displayedBalance,
  );

  const actual = useOrbit(
    (state) => state.player?.balance ?? 0,
  );

  const balance = Math.min(displayed, actual);

  const job = useOrbit((state) =>
    state.jobs.find((item) => item.game === "MINES"),
  );

  const previousBet = useOrbit((state) =>
    state.history.find((bet) => bet.game === "MINES"),
  );

  const { execute, pending, online } = useGameAction();

  const previousRound = useRef<string | null>(null);

  const knownOpened = useRef(new Set<number>());

  const [openedAt, setOpenedAt] = useState<
    Map<number, number>
  >(() => new Map());

  const terminalResult: MinesResult | null =
    job?.bet.result?.game === "MINES"
      ? job.bet.result
      : !active &&
          previousBet?.result?.game === "MINES"
        ? previousBet.result
        : null;

  const opened =
    terminalResult?.opened ??
    active?.opened ??
    EMPTY_OPENED;

  const currentRound =
    job?.bet.roundId ??
    active?.roundId ??
    previousBet?.roundId ??
    null;

  useEffect(() => {
    if (previousRound.current !== currentRound) {
      previousRound.current = currentRound;

      knownOpened.current = new Set(opened);

      const restored = new Map<number, number>();

      opened.forEach((cell) => {
        restored.set(cell, 0);
      });

      setOpenedAt(restored);

      return;
    }

    const fresh = opened.filter(
      (cell) => !knownOpened.current.has(cell),
    );

    if (!fresh.length) return;

    const now = serverClock.now();

    setOpenedAt((current) => {
      const next = new Map(current);

      for (const cell of fresh) {
        next.set(cell, now);
      }

      return next;
    });

    for (const cell of fresh) {
      knownOpened.current.add(cell);

      sound.crystal(cell);
    }
  }, [opened, currentRound]);

  const locked = pending || Boolean(job);

  const interactive =
    online &&
    Boolean(active) &&
    !locked;

  const currentMultiplier =
    active?.multiplier ??
    mineMultiplier(mines, 0);

  const nextMultiplier =
    active
      ? active.nextMultiplier
      : mineMultiplier(mines, 1);

  const available = active
    ? calculatePayout(
        active.stake,
        active.multiplier,
      )
    : 0;

  async function reveal(cell: number) {
    const current = useOrbit.getState().player?.mines;

    if (
      !interactive ||
      !current ||
      current.opened.includes(cell) ||
      current.roundId !== active?.roundId
    ) {
      return;
    }

    await execute({
      type: "MINES_REVEAL",
      roundId: current.roundId,
      cell,
      revision: current.revision,
    });
  }

  async function start() {
    if (
      locked ||
      active ||
      !validStake(amount, balance)
    ) {
      return;
    }

    await execute({
      type: "MINES_START",
      amount,
      mines,
    });
  }

  async function collect() {
    if (!active || locked) return;

    await execute({
      type: "MINES_COLLECT",
      roundId: active.roundId,
    });
  }

  const fallback = (
    <div className="flex h-full min-h-[340px] items-center justify-center p-5">
      <div className="grid w-full max-w-[420px] grid-cols-5 gap-2">
        {Array.from({ length: 25 }, (_, cell) => {
          const safe = opened.includes(cell);

          const revealFinal =
            !job &&
            !active &&
            terminalResult !== null;

          const mine =
            revealFinal &&
            terminalResult.positions.includes(cell);

          return (
            <Button
              key={cell}
              className="aspect-square p-0"
              disabled={!interactive || safe}
              onClick={() => void reveal(cell)}
              variant={
                safe
                  ? "success"
                  : mine
                    ? "danger"
                    : "default"
              }
            >
              {safe
                ? "◆"
                : mine
                  ? "✹"
                  : revealFinal
                    ? "◇"
                    : cell + 1}
            </Button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
      <div className="glass orbit-stage relative">
        <SpatialCanvas
          camera={{
            position: [0, 8, 5],
            fov: 42,
          }}
          impact={impact}
          fallback={fallback}
        >
          <MinesScene
            key={currentRound ?? "empty"}
            opened={opened}
            openedAt={openedAt}
            result={terminalResult}
            job={job}
            interactive={interactive}
            impact={impact}
            onReveal={(cell) => void reveal(cell)}
          />
        </SpatialCanvas>

        <div className="pointer-events-none absolute left-4 top-4">
          <div className="eyebrow text-orbit-emerald">
            Cyber Vault
          </div>

          <div className="numeric mt-1 text-xs text-white/55">
            {active
              ? `${active.opened.length} / ${
                  25 - active.mines
                } открыто`
              : job
                ? "Раскрытие карты"
                : "Хранилище 5 × 5"}
          </div>
        </div>

        {!active && !job && previousBet && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
            <div className="glass-raised numeric px-5 py-3">
              {previousBet.status === "REFUNDED"
                ? "Ставка возвращена"
                : previousBet.payout > 0
                  ? `${formatCredits(
                      previousBet.payout,
                    )} DEMO`
                  : "Обнаружена мина"}
            </div>
          </div>
        )}
      </div>

      <GameControls>
        <StakeInput
          value={active?.stake ?? amount}
          balance={balance}
          onChange={setAmount}
          disabled={Boolean(active) || locked}
          label="Ставка"
        />

        <div className="space-y-3">
          <div className="flex justify-between">
            <div className="eyebrow">
              Количество мин
            </div>

            <div className="numeric text-orbit-scarlet">
              {active?.mines ?? mines}
            </div>
          </div>

          <input
            aria-label="Количество мин"
            type="range"
            min={1}
            max={24}
            step={1}
            value={active?.mines ?? mines}
            className="orbit-range w-full"
            disabled={Boolean(active) || locked}
            onChange={(event) =>
              setMines(Number(event.target.value))
            }
          />

          <div className="grid grid-cols-5 gap-1.5">
            {[1, 3, 5, 10, 24].map((value) => (
              <Button
                key={value}
                className="px-0"
                variant={
                  (active?.mines ?? mines) === value
                    ? "primary"
                    : "default"
                }
                disabled={Boolean(active) || locked}
                onClick={() => setMines(value)}
              >
                {value}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <GameMetric
            label="Сейчас"
            value={formatMultiplier(currentMultiplier)}
            color="#46f2ad"
          />

          <GameMetric
            label="Следующая"
            value={
              nextMultiplier === null
                ? "—"
                : formatMultiplier(nextMultiplier)
            }
            color="#55e8ff"
          />
        </div>

        <GameMetric
          label="Можно забрать"
          value={`${formatCredits(available)} DEMO`}
          color="#46f2ad"
        />

        {active ? (
          <Button
            variant="success"
            className="w-full py-4"
            disabled={!online || locked}
            onClick={() => void collect()}
          >
            {active.opened.length === 0
              ? "Вернуть ставку"
              : `Забрать ${formatCredits(available)}`}
          </Button>
        ) : (
          <Button
            variant="primary"
            className="w-full py-4"
            disabled={
              !online ||
              locked ||
              !validStake(amount, balance)
            }
            onClick={() => void start()}
          >
            {job
              ? "Завершение раунда…"
              : "Открыть хранилище"}
          </Button>
        )}

        <p className="text-xs leading-5 text-white/40">
          Активная карта хранится на сервере.
          После обновления страницы можно продолжить
          незавершённый раунд.
        </p>
      </GameControls>
    </div>
  );
}
