"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  hashString,
} from "@/lib/graphics/procedural";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import type {
  SimulationRequest,
  SimulationData,
} from "./physics";

type WorkerResponse =
  | {
      ok: true;

      data: SimulationData;
    }
  | {
      ok: false;

      id: string;

      message: string;
    };

export function useTrajectory(
  job: PresentationJob | undefined,
  initialRotorAngle: number,
  initialDeflectorOffset: number,
) {
  const workerRef =
    useRef<Worker | null>(null);

  const requested =
    useRef<string | null>(null);

  const [trajectory, setTrajectory] =
    useState<SimulationData | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    let worker: Worker;

    try {
      worker = new Worker(
        new URL(
          "./simulation.worker.ts",
          import.meta.url,
        ),

        {
          type: "module",

          name: "orbit-roulette-physics",
        },
      );
    } catch {
      setError(
        "Браузер не поддерживает фоновую симуляцию",
      );

      return;
    }

    workerRef.current = worker;

    worker.onmessage = (
      event: MessageEvent<WorkerResponse>,
    ) => {
      const result = event.data;

      if (result.ok) {
        if (
          result.data.id !==
          requested.current
        ) {
          return;
        }

        setTrajectory(result.data);

        setError(null);
      } else {
        if (
          result.id === requested.current
        ) {
          setError(result.message);
        }
      }
    };

    worker.onerror = () => {
      setError(
        "Не удалось рассчитать траекторию",
      );
    };

    return () => {
      worker.terminate();

      workerRef.current = null;

      requested.current = null;
    };
  }, []);

  useEffect(() => {
    const result = job?.bet.result;

    if (
      !job ||
      result?.game !== "ROULETTE" ||
      !workerRef.current ||
      requested.current === job.id
    ) {
      return;
    }

    requested.current = job.id;

    setError(null);

    setTrajectory(null);

    const request: SimulationRequest = {
      id: job.id,

      number: result.number,

      seed: hashString(job.id),

      initialRotorAngle,

      initialDeflectorOffset,
    };

    workerRef.current.postMessage(request);
  }, [
    job,
    initialRotorAngle,
    initialDeflectorOffset,
  ]);

  return {
    trajectory,

    error,
  };
}
