"use client";

import {
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
} from "framer-motion";

import {
  GAME_LIST,
  type GameMeta,
} from "@/lib/games";

import { sound } from "@/lib/audio/SoundEngine";

import { useOrbit } from "@/stores/orbit";

import {
  Badge,
} from "@/components/ui/primitives";

function OrbitalArtwork({
  game,
}: {
  game: GameMeta;
}) {
  const reduced = useReducedMotion();

  const Icon = game.icon;

  return (
    <div
      aria-hidden="true"
      className={
        "pointer-events-none absolute -right-8 " +
        "-top-8 h-64 w-64"
      }
    >
      <motion.svg
        viewBox="0 0 260 260"
        className="absolute inset-0 h-full w-full"
        animate={
          reduced
            ? undefined
            : {
                rotate: [0, 360],
              }
        }
        transition={{
          duration: 80,
          ease: "linear",
          repeat: Infinity,
        }}
      >
        {Array.from(
          { length: 7 },
          (_, index) => {
            const radius =
              62 + index * 8;

            return (
              <ellipse
                key={index}
                cx="130"
                cy="130"
                rx={radius}
                ry={radius * 0.58}
                fill="none"
                stroke={game.color}
                strokeWidth={0.7}
                strokeOpacity={
                  0.22 - index * 0.02
                }
                transform={
                  `rotate(${index * 24} 130 130)`
                }
              />
            );
          },
        )}

        {Array.from(
          { length: 18 },
          (_, index) => {
            const angle =
              index *
              Math.PI *
              2 /
              18;

            const radius =
              65 +
              Math.sin(index * 2.42) *
              30;

            return (
              <circle
                key={index}
                cx={
                  130 +
                  Math.cos(angle) *
                  radius
                }
                cy={
                  130 +
                  Math.sin(angle) *
                  radius
                }
                r={
                  index % 4 === 0
                    ? 1.8
                    : 0.8
                }
                fill={game.color}
                opacity={0.55}
              />
            );
          },
        )}
      </motion.svg>

      <div
        className={
          "absolute inset-0 grid place-items-center"
        }
      >
        <Icon
          strokeWidth={0.8}
          size={95}
          style={{
            color: game.color,
            opacity: 0.18,

            filter:
              `drop-shadow(0 0 24px ${game.color}70)`,
          }}
        />
      </div>
    </div>
  );
}

export function GameLobby() {
  const selectGame = useOrbit(
    (state) => state.selectGame,
  );

  const openFair = useOrbit(
    (state) => state.openFair,
  );

  const crashPhase = useOrbit(
    (state) => state.crash?.phase,
  );

  return (
    <div className="space-y-6">
      <div
        className={
          "flex flex-wrap items-end " +
          "justify-between gap-4 px-1 pt-2"
        }
      >
        <div>
          <div className="eyebrow flex items-center gap-2">
            <Sparkles
              size={13}
              className="text-orbit-cyan"
            />

            Spatial Playground
          </div>

          <h1
            className={
              "mt-3 text-3xl font-medium " +
              "tracking-[-0.06em] sm:text-5xl"
            }
          >
            Выберите
            <span className="text-white/35">
              {" "}орбиту.
            </span>
          </h1>
        </div>

        <button
          type="button"
          className={
            "flex items-center gap-2 text-xs " +
            "text-white/45 hover:text-white"
          }
          onClick={() => openFair()}
        >
          <ShieldCheck
            size={15}
            className="text-orbit-emerald"
          />

          Проверка результатов
        </button>
      </div>

      <div
        className={
          "grid grid-cols-1 gap-4 " +
          "md:grid-cols-2 xl:grid-cols-3"
        }
      >
        {GAME_LIST.map((game, index) => {
          const Icon = game.icon;

          const featured =
            game.id === "CRASH";

          return (
            <motion.button
              key={game.id}
              type="button"
              initial={{
                opacity: 0,
                y: 18,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              whileHover={{
                y: -5,
              }}
              whileTap={{
                scale: 0.985,
              }}
              transition={{
                type: "spring",

                stiffness: 250,
                damping: 25,

                delay: index * 0.035,
              }}
              onClick={() => {
                sound.click();

                selectGame(game.id);
              }}
              className={[
                "glass group relative isolate",
                "min-h-[250px] overflow-hidden",
                "p-6 text-left",

                featured
                  ? "md:col-span-2 md:min-h-[310px]"
                  : "",
              ].join(" ")}
            >
              <div
                className={
                  "absolute inset-0 -z-10 " +
                  "transition-opacity duration-500 " +
                  "group-hover:opacity-100"
                }
                style={{
                  background: `radial-gradient(
                    ellipse at 85% 10%,
                    ${game.color}18,
                    ${game.secondary}08 48%,
                    transparent 78%
                  )`,
                }}
              />

              <div className="stage-grid absolute inset-0 -z-10" />

              <OrbitalArtwork game={game} />

              <div
                className={
                  "relative flex h-full flex-col " +
                  "justify-between gap-10"
                }
              >
                <div className="flex items-center justify-between">
                  <div
                    className={
                      "grid h-12 w-12 " +
                      "place-items-center rounded-2xl border"
                    }
                    style={{
                      color: game.color,

                      backgroundColor:
                        `${game.color}0D`,

                      borderColor:
                        `${game.color}20`,
                    }}
                  >
                    <Icon
                      size={24}
                      strokeWidth={1.5}
                    />
                  </div>

                  <ArrowUpRight
                    size={21}
                    className={
                      "text-white/30 transition-all " +
                      "group-hover:-translate-y-1 " +
                      "group-hover:translate-x-1 " +
                      "group-hover:text-white"
                    }
                  />
                </div>

                <div className="space-y-3">
                  <Badge color={game.color}>
                    {featured && crashPhase
                      ? crashPhase === "WAITING"
                        ? "Приём ставок"
                        : crashPhase === "FLYING"
                          ? "В полёте"
                          : "Раунд завершён"
                      : game.category}
                  </Badge>

                  <div>
                    <h2
                      className={[
                        "font-medium tracking-[-0.055em]",

                        featured
                          ? "text-5xl"
                          : "text-3xl",
                      ].join(" ")}
                    >
                      {game.title}
                    </h2>

                    <p className="mt-2 max-w-[270px] text-sm leading-6 text-white/45">
                      {game.description}
                    </p>
                  </div>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      <p className="px-1 text-xs leading-5 text-white/35">
        Развлекательный симулятор. DEMO-кредиты
        не имеют денежной стоимости и не подлежат выводу.
      </p>
    </div>
  );
}
