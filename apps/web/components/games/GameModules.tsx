"use client";

import dynamic from "next/dynamic";

import type { Game } from "@orbit/shared";

function SceneLoader() {
  return (
    <div
      className="glass orbit-stage relative flex items-center justify-center"
      role="status"
      aria-label="Подготовка трёхмерной сцены"
    >
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-16 w-16">
          <div className="absolute inset-0 rounded-full border border-orbit-cyan/15" />

          <div className="absolute inset-1 animate-spin rounded-full border-2 border-transparent border-t-orbit-cyan border-r-orbit-cyan/40" />

          <div className="absolute inset-4 rounded-full bg-orbit-cyan/20 blur-md" />

          <div className="absolute inset-[23px] rounded-full bg-orbit-cyan shadow-cyan" />
        </div>

        <div className="text-center">
          <div className="eyebrow text-orbit-cyan">
            NEON ORBIT
          </div>

          <p className="mt-2 text-sm text-white/45">
            Подготовка сцены…
          </p>
        </div>
      </div>
    </div>
  );
}

const CrashGame = dynamic(
  () =>
    import("./crash/CrashGame").then(
      (module) => module.CrashGame,
    ),
  {
    ssr: false,
    loading: SceneLoader,
  },
);

const RouletteGame = dynamic(
  () =>
    import("./roulette/RouletteGame").then(
      (module) => module.RouletteGame,
    ),
  {
    ssr: false,
    loading: SceneLoader,
  },
);

const PlinkoGame = dynamic(
  () =>
    import("./plinko/PlinkoGame").then(
      (module) => module.PlinkoGame,
    ),
  {
    ssr: false,
    loading: SceneLoader,
  },
);

const MinesGame = dynamic(
  () =>
    import("./mines/MinesGame").then(
      (module) => module.MinesGame,
    ),
  {
    ssr: false,
    loading: SceneLoader,
  },
);

const WheelGame = dynamic(
  () =>
    import("./wheel/WheelGame").then(
      (module) => module.WheelGame,
    ),
  {
    ssr: false,
    loading: SceneLoader,
  },
);

const DiceGame = dynamic(
  () =>
    import("./dice/DiceGame").then(
      (module) => module.DiceGame,
    ),
  {
    ssr: false,
    loading: SceneLoader,
  },
);

const SlotsGame = dynamic(
  () => import("./slots/SlotsGame").then(
    (module) => module.SlotsGame,
  ),
  {
    ssr: false,
    loading: () => <SceneLoader />,
  },
);

const MODULES = {
  CRASH: CrashGame,
  ROULETTE: RouletteGame,
  PLINKO: PlinkoGame,
  MINES: MinesGame,
  WHEEL: WheelGame,
  DICE: DiceGame,
  SLOTS: SlotsGame,
} satisfies Record<Game, React.ComponentType>;

export function hasGameModule(game: Game): boolean {
  return Object.hasOwn(MODULES, game);
}

export function GameModules({
  game,
}: {
  game: Game;
}) {
  const Module = MODULES[game];

  return <Module />;
}
