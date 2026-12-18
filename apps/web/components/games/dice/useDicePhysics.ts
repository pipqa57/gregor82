"use client";

import { useEffect, useState } from "react";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import { hashString } from "@/lib/graphics/procedural";

import type {
  DicePhysicsRequest,
  DicePhysicsResponse,
  DicePhysicsSuccess,
} from "./protocol";

type PhysicsState =
  | { status: "IDLE" }
  | { status: "CALCULATING"; id: string }
  | {
      status: "READY";
      id: string;
      data: DicePhysicsSuccess;
    }
  | {
      status: "FAILED";
      id: string;
      message: string;
    };

export function useDicePhysics(
  job: PresentationJob | undefined,
) {
  const [state, setState] = useState<PhysicsState>({
    status: "IDLE",
  });

  const id = job?.id;

  const result =
    job?.bet.result?.game === "DICE"
      ? job.bet.result
      : null;

  const first = result?.dice[0];
  const second = result?.dice[1];

  useEffect(() => {
    if (!id || first === undefined || second === undefined) {
      return;
    }

    let disposed = false;

    let worker: Worker | null = null;

    let timeout: ReturnType<typeof setTimeout> | null =
      null;

    function fail(message: string) {
      if (disposed) return;

      setState({
        status: "FAILED",
        id: id!,
        message,
      });

      worker?.terminate();
    }

    setState({
      status: "CALCULATING",
      id,
    });

    try {
      worker = new Worker(
        new URL("./physics.worker.ts", import.meta.url),
        {
          type: "module",
          name: "orbit-dice-physics",
        },
      );

      worker.onmessage = (
        event: MessageEvent<DicePhysicsResponse>,
      ) => {
        if (disposed || event.data.id !== id) {
          return;
        }

        if (timeout !== null) {
          clearTimeout(timeout);
        }

        if (!event.data.ok) {
          fail(event.data.message);

          return;
        }

        setState({
          status: "READY",
          id,
          data: event.data,
        });

        worker?.terminate();
      };

      worker.onerror = () => {
        if (timeout !== null) {
          clearTimeout(timeout);
        }

        fail("Физический модуль недоступен");
      };

      const request: DicePhysicsRequest = {
        id,
        seed: hashString(id),
        dice: [first, second],
      };

      worker.postMessage(request);

      timeout = setTimeout(() => {
        fail("Превышено время расчёта физики");
      }, 2300);
    } catch {
      fail(
        "Браузер не поддерживает вычислительный Worker",
      );
    }

    return () => {
      disposed = true;

      if (timeout !== null) {
        clearTimeout(timeout);
      }

      worker?.terminate();
    };
  }, [id, first, second]);

  if (!id) {
    return state.status === "READY"
      ? state
      : ({ status: "IDLE" } as const);
  }

  if ("id" in state && state.id === id) {
    return state;
  }

  return {
    status: "CALCULATING",
    id,
  } as const;
}
