"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import type { BetView } from "@orbit/shared";

import {
  SpatialCanvas,
} from "@/components/graphics/SpatialCanvas";

import { useOrbit } from "@/stores/orbit";

import {
  RouletteScene,
} from "./RouletteScene";

import {
  RouletteControls,
} from "./RouletteControls";

import {
  RouletteResult,
} from "./RouletteResult";

import {
  useTrajectory,
} from "./useTrajectory";

export function RouletteGame() {
  const job = useOrbit(
    (state) =>
      state.jobs.find(
        (entry) =>
          entry.game === "ROULETTE",
      ),
  );

  const history = useOrbit(
    (state) => state.history,
  );

  const initialRotor = useRef(0);

  const initialDeflectors = useRef(0);

  const previousJobId =
    useRef<string | null>(null);

  const [result, setResult] =
    useState<BetView | null>(null);

  const {
    trajectory,
    error,
  } = useTrajectory(
    job,

    initialRotor.current,

    initialDeflectors.current,
  );

  useEffect(() => {
    if (job) {
      previousJobId.current = job.id;

      setResult(null);

      return;
    }

    if (!previousJobId.current) {
      return;
    }

    const completed = history.find(
      (bet) =>
        bet.id === previousJobId.current &&
        bet.game === "ROULETTE",
    );

    if (completed) {
      setResult(completed);

      previousJobId.current = null;
    }
  }, [job, history]);

  return (
    <div className="space-y-4">
      <div
        className={
          "glass orbit-stage " +
          "bg-[radial-gradient(ellipse_at_center,#25202A_0%,#0A0C13_72%)]"
        }
      >
        {!error && (
          <SpatialCanvas
            camera={{
              position: [0, 8.8, 8.3],

              fov: 44,
            }}
            fallback={
              <div className="text-sm text-white/55">
                {job
                  ? "Раунд выполняется"
                  : "Ожидание ставки"}
              </div>
            }
          >
            <RouletteScene
              job={job}
              trajectory={trajectory}
              initialRotor={initialRotor}
              initialDeflectors={initialDeflectors}
            />
          </SpatialCanvas>
        )}

        {error && (
          <div className="absolute inset-0 grid place-items-center p-6">
            <div className="glass-raised max-w-sm space-y-3 p-5 text-center">
              <p className="text-sm">
                {error}
              </p>

              <p className="text-xs leading-5 text-white/40">
                Ставка обрабатывается сервером.
                Результат будет доступен в истории
                после завершения раунда.
              </p>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute left-5 top-5 z-10">
          <div className="eyebrow text-white/45">
            IMPERIAL EUROPEAN
          </div>

          <div className="mt-2 text-xs text-white/60">
            {job
              ? trajectory?.id === job.id
                ? "Шарик в движении"
                : "Подготовка вращения"
              : "Приём ставок"}
          </div>
        </div>

        <RouletteResult
          bet={job ? null : result}
        />
      </div>

      <RouletteControls
        spinning={Boolean(job)}
      />
    </div>
  );
}
