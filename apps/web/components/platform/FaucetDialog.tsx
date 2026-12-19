"use client";

import { useEffect, useState } from "react";

import { Coins } from "lucide-react";

import { requestFaucet } from "@/lib/network/realtime";

import { serverClock } from "@/lib/network/clock";

import { useOrbit } from "@/stores/orbit";

import { usePlatform } from "@/stores/platform";

import { Button } from "@/components/ui/primitives";

import { PlatformModal } from "./PlatformModal";

export function FaucetDialog() {
  const open = usePlatform(
    (state) => state.faucetOpen,
  );

  const setOpen = usePlatform(
    (state) => state.setFaucetOpen,
  );

  const availableAt = useOrbit(
    (state) => state.player?.faucetAvailableAt ?? 0,
  );

  const online = useOrbit(
    (state) => state.connection === "ONLINE",
  );

  const [remaining, setRemaining] = useState(0);

  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;

    function update() {
      setRemaining(
        Math.max(
          0,

          Math.ceil(
            (availableAt - serverClock.now()) /
              1000,
          ),
        ),
      );
    }

    update();

    const interval = window.setInterval(
      update,
      500,
    );

    return () => window.clearInterval(interval);
  }, [open, availableAt]);

  async function claim() {
    if (
      pending ||
      !online ||
      remaining > 0
    ) {
      return;
    }

    setPending(true);

    try {
      await requestFaucet();

      setOpen(false);
    } catch (error) {
      useOrbit.getState().notify(
        error instanceof Error
          ? error.message
          : "Не удалось получить DEMO-кредиты",

        "error",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <PlatformModal
      open={open}
      title="Пополнение DEMO-баланса"
      onClose={() => setOpen(false)}
    >
      <div className="flex justify-center py-4">
        <div className="rounded-full border border-orbit-emerald/20 bg-orbit-emerald/10 p-6">
          <Coins
            size={44}
            className="text-orbit-emerald"
          />
        </div>
      </div>

      <p className="text-sm leading-6 text-white/60">
        Получите виртуальные DEMO-кредиты.
        Они используются только внутри локальной платформы
        и не имеют денежной стоимости.
      </p>

      <Button
        variant="success"
        className="w-full py-4"
        disabled={
          !online ||
          pending ||
          remaining > 0
        }
        onClick={() => void claim()}
      >
        {remaining > 0
          ? `Доступно через ${remaining} сек.`
          : pending
            ? "Получение…"
            : "Получить DEMO-кредиты"}
      </Button>
    </PlatformModal>
  );
}
