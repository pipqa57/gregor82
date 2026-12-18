import { simulateDice } from "./physics";

import type {
  DicePhysicsRequest,
  DicePhysicsResponse,
} from "./protocol";

interface WorkerPort {
  onmessage:
    | ((event: MessageEvent<DicePhysicsRequest>) => void)
    | null;

  postMessage: (
    response: DicePhysicsResponse,
    transfer?: Transferable[],
  ) => void;
}

const scope = globalThis as unknown as WorkerPort;

scope.onmessage = (
  event: MessageEvent<DicePhysicsRequest>,
) => {
  const request = event.data;

  try {
    const simulation = simulateDice(request);

    scope.postMessage(simulation, [
      simulation.frames.buffer as ArrayBuffer,
      simulation.impacts.buffer as ArrayBuffer,
    ]);
  } catch (error) {
    scope.postMessage({
      ok: false,
      id: request.id,
      message:
        error instanceof Error
          ? error.message
          : "Ошибка физической симуляции",
    });
  }
};
