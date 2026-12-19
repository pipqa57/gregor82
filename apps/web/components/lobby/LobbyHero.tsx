"use client";

import {
  useEffect,
  useState,
} from "react";

import Link from "next/link";

import {
  ArrowUpRight,
  Radio,
  Users,
} from "lucide-react";

import { motion } from "framer-motion";

import { useOrbit } from "@/stores/orbit";

import { usePlatform } from "@/stores/platform";

import {
  visualCrashX100,
} from "@/lib/network/clock";

export function LobbyHero() {
  const crash = useOrbit(
    (state) => state.crash,
  );

  const overview = usePlatform(
    (state) => state.overview,
  );

  const [multiplier, setMultiplier] =
    useState(100);

  useEffect(() => {
    function update() {
      const current = useOrbit.getState().crash;

      if (!current) return;

      setMultiplier(
        current.phase === "FLYING"
          ? visualCrashX100(current)
          : current.multiplierX100,
      );
    }

    update();

    const interval = window.setInterval(
      update,
      80,
    );

    return () => window.clearInterval(interval);
  }, []);

  const status =
    crash?.phase === "FLYING"
      ? "Полёт"
      : crash?.phase === "CRASHED"
        ? "Раунд завершён"
        : "Подготовка к старту";

  const accent =
    crash?.phase === "CRASHED"
      ? "#FF718D"
      : "#55E8FF";

  return (
    <section
      className="platform-hero spatial-surface"
    >
      <div className="platform-orbit" />

      <div className="relative z-10 max-w-xl">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-orbit-cyan/20 bg-orbit-cyan/10 px-3 py-1.5 text-xs text-orbit-cyan">
            <Radio size={14} />

            LIVE CRASH
          </span>

          <span className="text-xs text-white/45">
            {status}
          </span>
        </div>

        <h1 className="text-3xl font-semibold tracking-[-0.055em] sm:text-5xl">
          Orbital Ascent
        </h1>

        <div
          className="numeric my-4 text-5xl font-semibold tracking-[-0.06em] sm:text-7xl"
          style={{
            color: accent,

            textShadow: `0 0 55px ${accent}36`,
          }}
        >
          {(multiplier / 100).toFixed(2)}×
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-6">
          <motion.div
            whileHover={{ y: -3 }}

            whileTap={{ scale: 0.97 }}
          >
            <Link
              href="/games/crash"
              className="
                inline-flex
                items-center
                gap-4
                rounded-2xl
                bg-orbit-cyan
                px-6
                py-3.5
                font-semibold
                text-[#04131b]
                shadow-cyan
              "
            >
              Открыть Crash

              <ArrowUpRight size={19} />
            </Link>
          </motion.div>

          <div className="flex items-center gap-2 text-sm text-white/55">
            <Users size={16} />

            <span className="numeric">
              {overview?.online ?? "—"}
            </span>

            онлайн

            {Boolean(overview?.botsOnline) && (
              <span className="text-xs text-white/35">
                + {overview?.botsOnline} ботов
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
