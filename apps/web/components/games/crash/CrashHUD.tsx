"use client";

import {
  useEffect,
  useRef,
} from "react";

import {
  motion,
} from "framer-motion";

import { useOrbit } from "@/stores/orbit";

import {
  serverClock,
  visualCrashX100,
} from "@/lib/network/clock";

export function CrashHUD() {
  const phase = useOrbit(
    (state) => state.crash?.phase,
  );

  const value =
    useRef<HTMLSpanElement>(null);

  const progress =
    useRef<HTMLDivElement>(null);

  const highMultiplier =
    useRef(false);

  useEffect(() => {
    let animation = 0;

    let previousText = "";

    function update() {
      const crash =
        useOrbit.getState().crash;

      if (crash && value.current) {
        const now = serverClock.now();

        let text: string;

        if (crash.phase === "WAITING") {
          const seconds = Math.max(
            0,
            (crash.startsAt - now) / 1000,
          );

          text = seconds.toFixed(1);

          if (progress.current) {
            progress.current.style.transform =
              `scaleX(${Math.min(
                1,
                seconds / 5,
              )})`;
          }
        } else {
          const x =
            visualCrashX100(
              crash,
              now,
            ) / 100;

          text = `${x.toFixed(2)}×`;

          const high =
            x >= 5 &&
            crash.phase === "FLYING";

          if (
            high !== highMultiplier.current
          ) {
            highMultiplier.current = high;

            value.current.style.textShadow =
              high
                ? "0 0 36px rgba(85,232,255,.58)"
                : "";
          }
        }

        if (text !== previousText) {
          value.current.textContent = text;

          previousText = text;
        }
      }

      animation =
        requestAnimationFrame(update);
    }

    update();

    return () => {
      cancelAnimationFrame(animation);
    };
  }, []);

  return (
    <div
      className={
        "pointer-events-none absolute inset-x-0 " +
        "top-6 z-20 flex flex-col items-center " +
        "sm:top-8"
      }
    >
      <motion.div
        key={phase}
        initial={{
          opacity: 0,
          y: -8,
        }}
        animate={{
          opacity: 1,
          y: 0,
        }}
        className={[
          "mb-2 rounded-full border px-3 py-1.5",
          "text-[10px] font-semibold tracking-[0.19em]",
          "backdrop-blur-xl",

          phase === "CRASHED"
            ? "border-orbit-scarlet/25 bg-orbit-scarlet/10 text-orbit-scarlet"
            : "border-white/10 bg-black/20 text-white/70",
        ].join(" ")}
      >
        {phase === "WAITING"
          ? "ДО СТАРТА"
          : phase === "FLYING"
            ? "ПОЛЁТ"
            : phase === "CRASHED"
              ? "СВЯЗЬ ПОТЕРЯНА"
              : "СИНХРОНИЗАЦИЯ"}
      </motion.div>

      <span
        ref={value}
        className={[
          "numeric text-[clamp(3rem,7vw,7rem)]",
          "font-semibold leading-none",
          "tracking-[-0.075em]",
          "drop-shadow-[0_4px_24px_rgba(0,0,0,.55)]",

          phase === "CRASHED"
            ? "text-orbit-scarlet"
            : phase === "FLYING"
              ? "text-white"
              : "text-white/90",
        ].join(" ")}
      >
        —
      </span>

      {phase === "WAITING" && (
        <div className="mt-5 h-1 w-36 overflow-hidden rounded-full bg-white/10">
          <div
            ref={progress}
            className="h-full origin-left rounded-full bg-orbit-cyan shadow-cyan"
          />
        </div>
      )}
    </div>
  );
}
