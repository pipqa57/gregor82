"use client";

import { useCallback, useRef, useState } from "react";

import { sendPersonal } from "@/lib/network/realtime";
import { useOrbit } from "@/stores/orbit";

type PersonalInput = Parameters<typeof sendPersonal>[0];

export function useGameAction() {
  const [pending, setPending] = useState(false);

  const locked = useRef(false);

  const online = useOrbit(
    (state) => state.connection === "ONLINE",
  );

  const execute = useCallback(
    async (input: PersonalInput): Promise<boolean> => {
      if (locked.current) return false;

      const state = useOrbit.getState();

      if (
        state.connection !== "ONLINE" ||
        !state.player
      ) {
        state.notify(
          "Нет соединения с игровым сервером",
          "error",
        );

        return false;
      }

      locked.current = true;
      setPending(true);

      try {
        await sendPersonal(input);

        return true;
      } catch (error) {
        useOrbit.getState().notify(
          error instanceof Error
            ? error.message
            : "Не удалось выполнить команду",
          "error",
        );

        return false;
      } finally {
        locked.current = false;
        setPending(false);
      }
    },
    [],
  );

  return {
    pending,
    online,
    execute,
  };
}
