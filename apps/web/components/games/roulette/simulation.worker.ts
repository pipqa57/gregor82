import {
  simulateRoulette,
  type SimulationRequest,
} from "./physics";

interface WorkerPort {
  onmessage: (
    event: MessageEvent<SimulationRequest>,
  ) => void;

  postMessage: (
    value: unknown,
    transfer?: Transferable[],
  ) => void;
}

const worker =
  globalThis as unknown as WorkerPort;

worker.onmessage = (
  event: MessageEvent<SimulationRequest>,
) => {
  try {
    const data = simulateRoulette(
      event.data,
    );

    worker.postMessage(
      {
        ok: true,
        data,
      },

      [
        data.samples.buffer as ArrayBuffer,

        data.impacts.buffer as ArrayBuffer,
      ],
    );
  } catch (error) {
    worker.postMessage({
      ok: false,

      id: event.data.id,

      message:
        error instanceof Error
          ? error.message
          : "Ошибка симуляции рулетки",
    });
  }
};

export {};
