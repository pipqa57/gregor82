"use client";

import type { ReactNode } from "react";

import type { Game } from "@orbit/shared";

import {
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";

import { GAME_META } from "@/lib/games";

import { useOrbit } from "@/stores/orbit";

import {
  Button,
  GlassPanel,
} from "@/components/ui/primitives";

import {
  RoundHistory,
} from "@/components/ui/RoundHistory";

import {
  formatCredits,
  formatMultiplier,
} from "@orbit/shared";

interface GameStageProps {
  game: Game;

  children?: ReactNode;
}

function GameSessionOverview({
  game,
}: {
  game: Game;
}) {
  const history = useOrbit(
    (state) => state.history,
  );

  const crash = useOrbit(
    (state) => state.crash,
  );

  const mines = useOrbit(
    (state) => state.player?.mines,
  );

  const openFair = useOrbit(
    (state) => state.openFair,
  );

  const rounds = history.filter(
    (bet) => bet.game === game,
  );

  const totalStake = rounds.reduce(
    (sum, bet) => sum + bet.stake,
    0,
  );

  const totalPayout = rounds.reduce(
    (sum, bet) => sum + bet.payout,
    0,
  );

  const meta = GAME_META[game];

  return (
    <GlassPanel className="space-y-6 p-5 sm:p-7">
      <div>
        <div className="eyebrow">
          Обзор игровой сессии
        </div>

        <h2 className="mt-3 text-2xl font-medium tracking-tight">
          {meta.subtitle}
        </h2>

        <p className="mt-2 text-sm text-white/45">
          {meta.description}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="glass-raised p-4">
          <div className="eyebrow">
            Ставок в истории
          </div>

          <div className="numeric mt-3 text-xl">
            {rounds.length}
          </div>
        </div>

        <div className="glass-raised p-4">
          <div className="eyebrow">
            Сумма ставок
          </div>

          <div className="numeric mt-3 text-xl">
            {formatCredits(totalStake)}
          </div>
        </div>

        <div className="glass-raised p-4">
          <div className="eyebrow">
            Возврат
          </div>

          <div className="numeric mt-3 text-xl">
            {formatCredits(totalPayout)}
          </div>
        </div>
      </div>

      {game === "CRASH" && crash && (
        <div className="glass-raised space-y-3 p-5">
          <div className="eyebrow">
            Общий раунд
          </div>

          <div className="flex items-end justify-between gap-3">
            <span className="text-sm text-white/60">
              {crash.phase === "WAITING"
                ? "Приём ставок"
                : crash.phase === "FLYING"
                  ? "В полёте"
                  : "Завершён"}
            </span>

            <span
              className={
                "numeric text-3xl font-medium " +
                "text-orbit-cyan"
              }
            >
              {(crash.multiplierX100 / 100)
                .toFixed(2)}
              ×
            </span>
          </div>

          <code className="numeric block break-all text-[10px] text-white/30">
            {crash.seed.commitment}
          </code>
        </div>
      )}

      {game === "MINES" && mines && (
        <div className="glass-raised p-5">
          <div className="eyebrow">
            Активное хранилище
          </div>

          <div className="mt-3 flex justify-between gap-3">
            <span className="text-sm text-white/55">
              Открыто ячеек: {mines.opened.length}
            </span>

            <span className="numeric text-orbit-emerald">
              {formatMultiplier(
                mines.multiplier,
              )}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <div className="eyebrow">
          Завершённые ставки
        </div>

        {rounds.slice(0, 8).map((bet) => (
          <button
            key={bet.id}
            type="button"
            onClick={() => {
              openFair(bet.roundId);
            }}
            className={
              "flex w-full items-center " +
              "justify-between gap-3 rounded-xl " +
              "border border-white/[0.05] " +
              "bg-white/[0.02] p-3 " +
              "hover:bg-white/[0.05]"
            }
          >
            <span className="numeric text-xs text-white/45">
              {bet.roundId.slice(0, 10)}
            </span>

            <span className="numeric text-xs">
              {formatCredits(bet.stake)}
            </span>

            <span
              className={[
                "numeric text-xs",

                bet.payout > bet.stake
                  ? "text-orbit-emerald"
                  : "text-white/45",
              ].join(" ")}
            >
              {formatMultiplier(
                bet.multiplier,
              )}
            </span>
          </button>
        ))}

        {rounds.length === 0 && (
          <p className="text-sm text-white/35">
            Завершённых ставок в этой игре пока нет.
          </p>
        )}
      </div>
    </GlassPanel>
  );
}

export function GameStage({
  game,
  children,
}: GameStageProps) {
  const meta = GAME_META[game];

  const selectGame = useOrbit(
    (state) => state.selectGame,
  );

  const openFair = useOrbit(
    (state) => state.openFair,
  );

  const Icon = meta.icon;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            aria-label="Вернуться в лобби"
            className="!p-2.5"
            onClick={() => {
              selectGame(null);
            }}
          >
            <ArrowLeft size={18} />
          </Button>

          <Icon
            size={24}
            strokeWidth={1.5}
            style={{
              color: meta.color,
            }}
          />

          <div className="min-w-0">
            <h1 className="text-lg font-medium tracking-tight">
              {meta.title}
            </h1>

            <p className="truncate text-xs text-white/35">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          className="!px-3"
          aria-label="Проверить честность"
          onClick={() => openFair()}
        >
          <ShieldCheck
            size={17}
            className="text-orbit-emerald"
          />

          <span className="hidden text-xs sm:inline">
            Provably Fair
          </span>
        </Button>
      </div>

      <RoundHistory game={game} />

      {children ?? (
        <GameSessionOverview game={game} />
      )}
    </div>
  );
}
