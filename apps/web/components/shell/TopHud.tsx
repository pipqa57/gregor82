"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  Orbit,
  Plus,
  ShieldCheck,
  Volume2,
  VolumeX,
  MessageSquare,
  UserRound,
  SlidersHorizontal,
  X,
} from "lucide-react";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import { useOrbit } from "@/stores/orbit";

import {
  usePreferences,
} from "@/stores/preferences";

import {
  requestFaucet,
} from "@/lib/network/realtime";

import {
  serverClock,
} from "@/lib/network/clock";

import { sound } from "@/lib/audio/SoundEngine";

import {
  RollingNumber,
} from "@/components/ui/RollingNumber";

import {
  Badge,
  Button,
} from "@/components/ui/primitives";

export function TopHud() {
  const player = useOrbit(
    (state) => state.player,
  );

  const balance = useOrbit(
    (state) => state.displayedBalance,
  );

  const connection = useOrbit(
    (state) => state.connection,
  );

  const selectGame = useOrbit(
    (state) => state.selectGame,
  );

  const openFair = useOrbit(
    (state) => state.openFair,
  );

  const liveOpen = useOrbit(
    (state) => state.liveOpen,
  );

  const setLiveOpen = useOrbit(
    (state) => state.setLiveOpen,
  );

  const soundEnabled = usePreferences(
    (state) => state.soundEnabled,
  );

  const volume = usePreferences(
    (state) => state.volume,
  );

  const reducedEffects = usePreferences(
    (state) => state.reducedEffects,
  );

  const setSoundEnabled = usePreferences(
    (state) => state.setSoundEnabled,
  );

  const setVolume = usePreferences(
    (state) => state.setVolume,
  );

  const setReducedEffects = usePreferences(
    (state) => state.setReducedEffects,
  );

  const [settings, setSettings] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [remaining, setRemaining] =
    useState(0);

  const availableAt =
    player?.faucetAvailableAt ?? 0;

  useEffect(() => {
    const update = () => {
      setRemaining(
        Math.max(
          0,
          Math.ceil(
            (
              availableAt -
              serverClock.now()
            ) / 1000,
          ),
        ),
      );
    };

    update();

    const timer = setInterval(
      update,
      1000,
    );

    return () => clearInterval(timer);
  }, [availableAt]);

  async function faucet() {
    if (busy || remaining > 0) {
      return;
    }

    setBusy(true);

    try {
      await requestFaucet();

      useOrbit.getState().notify(
        "DEMO-кредиты начислены",
        "success",
      );
    } catch (error) {
      useOrbit.getState().notify(
        error instanceof Error
          ? error.message
          : "Ошибка начисления",
        "error",
      );
    } finally {
      setBusy(false);
    }
  }

  function toggleSound() {
    const enabled = !soundEnabled;

    sound.configure(enabled, volume);

    setSoundEnabled(enabled);

    if (enabled) {
      void sound.unlock().then(() => {
        sound.click();
      }).catch(() => undefined);
    }
  }

  return (
    <header
      className={
        "glass relative z-30 flex flex-wrap " +
        "items-center justify-between gap-3 " +
        "px-3 py-3 md:px-5"
      }
    >
      <button
        type="button"
        onClick={() => selectGame(null)}
        className="flex items-center gap-3"
        aria-label="Открыть лобби"
      >
        <div
          className={
            "grid h-10 w-10 place-items-center " +
            "rounded-2xl border border-orbit-cyan/15 " +
            "bg-orbit-cyan/[0.07]"
          }
        >
          <Orbit
            size={25}
            strokeWidth={1.4}
            className="text-orbit-cyan"
          />
        </div>

        <div className="hidden text-left sm:block">
          <div className="text-sm font-semibold tracking-[0.16em]">
            NEON ORBIT
          </div>

          <div className="text-[10px] tracking-[0.2em] text-white/35">
            SPATIAL 3.0
          </div>
        </div>
      </button>

      <div className="flex items-center gap-3">
        <div className="hidden xl:block">
          <Badge color="#46F2AD">
            DEMO MODE
          </Badge>
        </div>

        <div className="text-right">
          <div className="eyebrow">
            Баланс · DEMO
          </div>

          {player ? (
            <RollingNumber
              value={balance}
              className={
                "inline-block min-w-[100px] " +
                "text-lg font-semibold sm:text-xl"
              }
            />
          ) : (
            <span className="numeric text-white/35">
              ——
            </span>
          )}
        </div>

        <Button
          variant="primary"
          aria-label="Получить DEMO-кредиты"
          disabled={
            busy ||
            remaining > 0 ||
            connection !== "ONLINE" ||
            !player
          }
          onClick={() => void faucet()}
          className="!min-h-10 !px-3 !py-2"
        >
          <Plus size={16} />

          {remaining > 0 ? (
            <span className="numeric">
              {remaining}с
            </span>
          ) : (
            <span className="hidden sm:inline">
              Faucet
            </span>
          )}
        </Button>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          aria-label="Provably Fair"
          onClick={() => openFair()}
          className="!p-2.5"
        >
          <ShieldCheck
            size={19}
            className="text-orbit-emerald"
          />

          <span className="hidden text-xs lg:inline">
            Fair
          </span>
        </Button>

        <Button
          variant="ghost"
          aria-label={
            soundEnabled
              ? "Выключить звук"
              : "Включить звук"
          }
          aria-pressed={soundEnabled}
          onClick={toggleSound}
          className="!p-2.5"
          silent
        >
          {soundEnabled ? (
            <Volume2 size={19} />
          ) : (
            <VolumeX size={19} />
          )}
        </Button>

        <Button
          variant="ghost"
          aria-label="Лента и чат"
          aria-expanded={liveOpen}
          onClick={() => {
            setLiveOpen(!liveOpen);
          }}
          className="!p-2.5"
        >
          <MessageSquare size={19} />
        </Button>

        <Button
          variant="ghost"
          aria-label="Настройки и профиль"
          aria-expanded={settings}
          onClick={() => {
            setSettings(!settings);
          }}
          className="!p-2.5"
        >
          <UserRound size={19} />

          <span
            className={
              "hidden max-w-28 truncate " +
              "text-xs lg:inline"
            }
          >
            {player?.name ?? "Профиль"}
          </span>
        </Button>
      </div>

      <AnimatePresence>
        {settings && (
          <motion.div
            initial={{
              opacity: 0,
              y: -8,
              scale: 0.97,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.97,
            }}
            className={
              "glass-raised absolute right-2 top-[calc(100%+12px)] " +
              "z-50 w-[min(320px,calc(100vw-32px))] " +
              "space-y-5 p-5"
            }
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={17} />

                <span className="font-medium">
                  Настройки
                </span>
              </div>

              <Button
                variant="ghost"
                className="!p-1"
                aria-label="Закрыть настройки"
                onClick={() => {
                  setSettings(false);
                }}
              >
                <X size={18} />
              </Button>
            </div>

            <div>
              <div className="eyebrow">
                Профиль
              </div>

              <div className="mt-2 truncate text-sm">
                {player?.name ?? "Подключение…"}
              </div>

              <div className="numeric mt-1 truncate text-[10px] text-white/35">
                {player?.id}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span>Громкость</span>

                <span className="numeric text-white/50">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              <input
                aria-label="Громкость"
                type="range"
                className="orbit-range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(event) => {
                  const next =
                    Number(event.target.value) /
                    100;

                  setVolume(next);

                  sound.configure(
                    soundEnabled,
                    next,
                  );
                }}
              />
            </div>

            <label className="flex items-center justify-between gap-3 text-sm">
              Сниженные эффекты

              <input
                type="checkbox"
                checked={reducedEffects}
                onChange={(event) => {
                  setReducedEffects(
                    event.target.checked,
                  );
                }}
                className="h-4 w-4 accent-orbit-cyan"
              />
            </label>

            <p className="text-xs leading-5 text-white/40">
              Используются только виртуальные кредиты.
              Пополнение и вывод реальных денег отсутствуют.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
