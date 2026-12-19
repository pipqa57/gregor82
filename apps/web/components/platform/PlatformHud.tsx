"use client";

import Link from "next/link";

import {
  Menu,
  MessageSquareText,
  Orbit,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";

import { formatCredits } from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

import { usePlatform } from "@/stores/platform";

import { usePreferences } from "@/stores/preferences";

import { getVipProgress } from "@/lib/platform/vip";

import { RollingNumber } from "@/components/ui/RollingNumber";

import { PlayerAvatar } from "./PlayerAvatar";

export function PlatformHud() {
  const balance = useOrbit(
    (state) => state.displayedBalance,
  );

  const connected = useOrbit(
    (state) => state.connection === "ONLINE",
  );

  const playerName = useOrbit(
    (state) => state.player?.name,
  );

  const liveOpen = useOrbit(
    (state) => state.liveOpen,
  );

  const profile = usePlatform(
    (state) => state.profile,
  );

  const navigationOpen = usePlatform(
    (state) => state.navigationOpen,
  );

  const soundEnabled = usePreferences(
    (state) => state.soundEnabled,
  );

  const volume = usePreferences(
    (state) => state.volume,
  );

  const vip = getVipProgress(
    profile?.statistics.totalWagered ?? 0,
  );

  return (
    <header className="platform-hud">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="platform-icon md:hidden"
          aria-label="Открыть навигацию"
          aria-expanded={navigationOpen}
          onClick={() =>
            usePlatform.getState().setNavigationOpen(
              !navigationOpen,
            )
          }
        >
          <Menu size={21} />
        </button>

        <Link
          href="/"
          aria-label="NEON ORBIT — Лобби"
          className="flex items-center gap-3"
        >
          <span className="relative text-orbit-cyan">
            <Orbit size={31} />

            <span className="absolute inset-0 -z-10 rounded-full bg-orbit-cyan/20 blur-xl" />
          </span>

          <span className="hidden text-[15px] font-bold tracking-[0.14em] sm:block">
            NEON
            <span className="ml-1 text-orbit-cyan">
              ORBIT
            </span>
          </span>
        </Link>

        <span
          className="ml-2 hidden h-2 w-2 rounded-full lg:block"
          style={{
            background: connected
              ? "#46F2AD"
              : "#FF718D",

            boxShadow: connected
              ? "0 0 12px #46F2AD"
              : "none",
          }}
        />
      </div>

      <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-1.5">
        <div
          data-testid="hud-balance"
          className="min-w-0 px-1 sm:px-3"
        >
          <div className="hidden text-[9px] font-medium uppercase tracking-[0.16em] text-white/40 sm:block">
            DEMO Balance
          </div>

          <RollingNumber
            value={balance}
            format={formatCredits}
            className="numeric whitespace-nowrap text-sm font-semibold sm:text-base"
          />
        </div>

        <button
          type="button"
          data-testid="faucet"
          aria-label="Пополнить DEMO-баланс"
          onClick={() =>
            usePlatform.getState().setFaucetOpen(true)
          }
          className="
            flex
            h-9
            items-center
            gap-2
            rounded-xl
            bg-orbit-emerald
            px-2.5
            text-sm
            font-semibold
            text-[#051710]
            transition
            hover:brightness-110
            active:scale-95
            sm:px-4
          "
        >
          <Plus size={17} />

          <span className="hidden lg:block">
            Пополнить
          </span>
        </button>
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        <div className="hidden items-center gap-1 lg:flex">
          <button
            type="button"
            className="platform-icon"
            aria-label="Переключить звук"
            aria-pressed={soundEnabled}
            onClick={() =>
              usePreferences.setState({
                soundEnabled: !soundEnabled,
              })
            }
          >
            {soundEnabled
              ? <Volume2 size={19} />
              : <VolumeX size={19} />}
          </button>

          <input
            aria-label="Громкость"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            className="orbit-range w-16"
            onChange={(event) =>
              usePreferences.setState({
                volume: Number(event.target.value),
              })
            }
          />
        </div>

        <button
          type="button"
          className="platform-icon lg:hidden"
          aria-label="Звук"
          aria-pressed={soundEnabled}
          onClick={() =>
            usePreferences.setState({
              soundEnabled: !soundEnabled,
            })
          }
        >
          {soundEnabled
            ? <Volume2 size={18} />
            : <VolumeX size={18} />}
        </button>

        <button
          type="button"
          aria-label="Live-чат и выигрыши"
          aria-expanded={liveOpen}
          className="platform-icon"
          onClick={() =>
            useOrbit.setState({
              liveOpen: !liveOpen,
            })
          }
        >
          <MessageSquareText size={19} />
        </button>

        <Link
          href="/profile"
          data-testid="profile-link"
          className="flex items-center gap-3 rounded-2xl p-1 transition hover:bg-white/5"
        >
          <PlayerAvatar
            avatar={profile?.identity.avatar}
            size={37}
          />

          <div className="hidden max-w-36 xl:block">
            <div className="truncate text-sm font-medium">
              {profile?.identity.name ??
                playerName ??
                "Профиль"}
            </div>

            <div
              className="numeric text-[11px]"
              style={{
                color: vip.current.color,
              }}
            >
              LV. {vip.current.level}
              {" · "}
              {vip.current.name}
            </div>
          </div>
        </Link>
      </div>
    </header>
  );
}
