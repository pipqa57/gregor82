"use client";

import {
  useState,
} from "react";

import Link from "next/link";

import {
  BookOpen,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

import type { Game } from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

import { GAME_CATALOG } from "@/lib/platform/catalog";

import { GameModules } from "@/components/games/GameModules";

import { RoundHistory } from "@/components/ui/RoundHistory";

import { Button } from "@/components/ui/primitives";

import { PlatformModal } from "./PlatformModal";

interface GamePageProps {
  game: Game;
}

export function GamePage({
  game,
}: GamePageProps) {
  const [rulesOpen, setRulesOpen] =
    useState(false);

  const descriptor = GAME_CATALOG[game];

  const Icon = descriptor.icon;

  const previous = useOrbit((state) =>
    state.history.find(
      (bet) => bet.game === game,
    ),
  );

  const hasPending = useOrbit((state) =>
    state.jobs.some(
      (job) => job.game === game,
    ),
  );

  function openFairness() {
    const state = useOrbit.getState();

    if (hasPending) {
      state.notify(
        "Проверка нового раунда станет доступна после завершения анимации.",

        "info",
      );
    }

    state.openFair(previous?.roundId);
  }

  return (
    <article
      className="platform-game space-y-5"

      data-testid={`game-page-${game}`}
    >
      <header className="space-y-4">
        <nav
          aria-label="Хлебные крошки"

          className="flex items-center gap-2 text-xs text-white/45"
        >
          <Link
            href="/"
            className="hover:text-white"
          >
            Лобби
          </Link>

          <ChevronRight size={14} />

          <Link
            href="/#games"
            className="hover:text-white"
          >
            Игры
          </Link>

          <ChevronRight size={14} />

          <span className="text-white/80">
            {descriptor.name}
          </span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{
                color: descriptor.accent,

                background: `${descriptor.accent}14`,

                border:
                  `1px solid ${descriptor.accent}30`,
              }}
            >
              <Icon size={25} />
            </div>

            <div>
              <h1 className="platform-section-title">
                {descriptor.name}
              </h1>

              <div className="mt-1 text-xs text-white/40">
                {descriptor.subtitle}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="default"

              data-testid="game-fairness"

              onClick={openFairness}
            >
              <ShieldCheck size={16} />

              Честность раунда
            </Button>

            <Button
              variant="default"

              onClick={() => setRulesOpen(true)}
            >
              <BookOpen size={16} />

              Правила / Выплаты
            </Button>
          </div>
        </div>
      </header>

      <div
        key={game}

        data-testid="active-game-module"
      >
        <GameModules game={game} />
      </div>

      <RoundHistory game={game} />

      <PlatformModal
        open={rulesOpen}

        onClose={() => setRulesOpen(false)}

        title={`${descriptor.name} — Правила`}
      >
        <div className="space-y-5">
          <section>
            <h3 className="mb-3 font-medium">
              Как играть
            </h3>

            <ol className="list-decimal space-y-3 pl-5 text-sm leading-6 text-white/65">
              {descriptor.rules.map((rule) => (
                <li key={rule}>
                  {rule}
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h3 className="mb-3 font-medium">
              Выплаты
            </h3>

            <ul className="space-y-3 text-sm leading-6 text-white/65">
              {descriptor.payouts.map((payout) => (
                <li
                  key={payout}
                  className="rounded-xl bg-white/[0.04] p-3"
                >
                  {payout}
                </li>
              ))}
            </ul>
          </section>

          <p className="text-xs leading-5 text-white/40">
            Все коэффициенты обозначают общую выплату,
            включая исходную ставку.
            Используются исключительно DEMO-кредиты.
          </p>
        </div>
      </PlatformModal>
    </article>
  );
}
