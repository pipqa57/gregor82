"use client";

import type {
  CSSProperties,
} from "react";

import Link from "next/link";

import { usePathname } from "next/navigation";

import {
  House,
  ShieldCheck,
  Trophy,
  UserRound,
} from "lucide-react";

import {
  PLATFORM_GAMES,
  gameHref,
} from "@/lib/platform/catalog";

import { usePlatform } from "@/stores/platform";

export function PlatformDock() {
  const pathname = usePathname();

  const navigationOpen = usePlatform(
    (state) => state.navigationOpen,
  );

  return (
    <>
      {navigationOpen && (
        <button
          type="button"
          aria-label="Закрыть навигацию"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() =>
            usePlatform
              .getState()
              .setNavigationOpen(false)
          }
        />
      )}

      <nav
        aria-label="Основная навигация"
        data-open={navigationOpen}
        className="platform-dock spatial-surface"
      >
        <Link
          href="/"
          title="Лобби"
          aria-label="Лобби"
          data-active={pathname === "/"}
          className="platform-icon"
        >
          <House size={21} />
        </Link>

        <div className="my-1 h-px w-8 shrink-0 bg-white/10" />

        {PLATFORM_GAMES.map((game) => {
          const Icon = game.icon;

          const href = gameHref(game.id);

          return (
            <Link
              key={game.id}
              href={href}
              prefetch={false}
              title={game.name}
              aria-label={game.name}
              data-testid={`dock-${game.id}`}
              data-active={pathname === href}
              className="platform-icon"
              style={{
                "--icon-accent": game.accent,
              } as CSSProperties}
            >
              <Icon
                size={22}
                strokeWidth={1.75}
              />
            </Link>
          );
        })}

        <div className="my-1 h-px w-8 shrink-0 bg-white/10" />

        <Link
          href="/profile"
          title="Профиль"
          aria-label="Профиль и статистика"
          className="platform-icon"
          data-active={pathname === "/profile"}
        >
          <UserRound size={20} />
        </Link>

        <Link
          href="/leaderboard"
          title="Лидерборд"
          aria-label="Лидерборд"
          className="platform-icon"
          data-active={pathname === "/leaderboard"}
        >
          <Trophy size={20} />
        </Link>

        <Link
          href="/fairness"
          title="Provably Fair"
          aria-label="Проверка честности"
          className="platform-icon"
          data-active={pathname === "/fairness"}
        >
          <ShieldCheck size={21} />
        </Link>
      </nav>
    </>
  );
}
