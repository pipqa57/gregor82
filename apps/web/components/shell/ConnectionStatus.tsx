"use client";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import {
  LoaderCircle,
  WifiOff,
} from "lucide-react";

import { useOrbit } from "@/stores/orbit";

import {
  connectRealtime,
} from "@/lib/network/realtime";

import { Button } from "@/components/ui/primitives";

export function ConnectionStatus() {
  const connection = useOrbit(
    (state) => state.connection,
  );

  const error = useOrbit(
    (state) => state.connectionError,
  );

  const playerLoaded = useOrbit(
    (state) => Boolean(state.player),
  );

  const disconnected =
    connection === "OFFLINE" ||
    connection === "RECONNECTING";

  return (
    <AnimatePresence>
      {connection !== "ONLINE" && (
        <motion.div
          key="connection-status"
          initial={{
            opacity: 0,
            y: -12,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          exit={{
            opacity: 0,
            y: -12,
          }}
          role="status"
          className={
            "glass-raised flex flex-wrap " +
            "items-center gap-3 px-4 py-3"
          }
        >
          {disconnected ? (
            <WifiOff
              size={18}
              className="text-orbit-gold"
            />
          ) : (
            <LoaderCircle
              size={18}
              className="animate-spin text-orbit-cyan"
            />
          )}

          <div className="min-w-0 flex-1">
            <p className="text-sm">
              {connection === "OFFLINE"
                ? "Сервер недоступен"
                : connection === "RECONNECTING"
                  ? "Восстанавливаем соединение"
                  : "Синхронизация с сервером"}
            </p>

            <p className="mt-0.5 text-xs text-white/40">
              {playerLoaded
                ? "Игровые команды временно отключены"
                : "Загружаем DEMO-профиль и состояние игр"}
            </p>

            {error && (
              <p className="mt-1 break-all text-[10px] text-white/25">
                {error}
              </p>
            )}
          </div>

          {connection === "OFFLINE" && (
            <Button
              className="!min-h-9 !py-2"
              onClick={() => {
                void connectRealtime();
              }}
            >
              Повторить
            </Button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
