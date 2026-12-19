"use client";

import type {
  CSSProperties,
} from "react";

import Link from "next/link";

import { motion } from "framer-motion";

import { ArrowUpRight } from "lucide-react";

import {
  PLATFORM_GAMES,
  gameHref,
} from "@/lib/platform/catalog";

export function GameHub() {
  return (
    <section
      id="games"
      className="space-y-5"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-2 text-orbit-cyan">
            GAME HUB
          </div>

          <h2 className="platform-section-title">
            Выберите игру
          </h2>
        </div>

        <span className="numeric text-sm text-white/40">
          {PLATFORM_GAMES.length} игр
        </span>
      </div>

      <div className="game-hub">
        {PLATFORM_GAMES.map((game, index) => {
          const Icon = game.icon;

          return (
            <motion.div
              key={game.id}

              initial={{
                opacity: 0,

                y: 14,
              }}

              animate={{
                opacity: 1,

                y: 0,
              }}

              transition={{
                duration: 0.38,

                delay: index * 0.045,
              }}

              whileHover={{
                y: -5,
              }}

              whileTap={{
                scale: 0.985,
              }}
            >
              <Link
                href={gameHref(game.id)}

                prefetch={false}

                data-testid={`game-${game.id}`}

                className="hub-card"

                style={{
                  "--card-color": game.accent,
                } as CSSProperties}
              >
                <Icon
                  size={122}

                  strokeWidth={0.85}

                  className="hub-art"
                />

                <div className="flex justify-between gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl"
                    style={{
                      color: game.accent,

                      background: `${game.accent}14`,

                      border: `1px solid ${game.accent}27`,
                    }}
                  >
                    <Icon
                      size={23}
                      strokeWidth={1.7}
                    />
                  </div>

                  <span
                    className="h-fit rounded-full px-3 py-1 text-[10px] font-medium tracking-wider"
                    style={{
                      color: game.accent,

                      background: `${game.accent}12`,
                    }}
                  >
                    {game.badge}
                  </span>
                </div>

                <div className="mt-7">
                  <div className="text-xs text-white/45">
                    {game.category}
                  </div>

                  <div className="mt-1 flex items-center justify-between">
                    <h3 className="text-2xl font-semibold tracking-tight">
                      {game.name}
                    </h3>

                    <ArrowUpRight
                      size={19}
                      className="text-white/50"
                    />
                  </div>

                  <div className="mt-1 text-sm text-white/40">
                    {game.subtitle}
                  </div>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
