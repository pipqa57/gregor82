"use client";

import {
  useEffect,

  type ReactNode,
} from "react";

import { usePathname } from "next/navigation";

import { acquireOrbitRuntime } from "@/lib/network/runtime";

import { platformApi } from "@/lib/platform/api";

import { findGame } from "@/lib/platform/catalog";

import { useOrbit } from "@/stores/orbit";

import { usePlatform } from "@/stores/platform";

export function OrbitProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();

  const playerId = useOrbit(
    (state) => state.player?.id,
  );

  const revision = useOrbit(
    (state) => state.player?.revision,
  );

  const online = useOrbit(
    (state) => state.connection === "ONLINE",
  );

  const pendingPresentations = useOrbit(
    (state) => state.jobs.length,
  );

  useEffect(() => {
    return acquireOrbitRuntime();
  }, []);

  useEffect(() => {
    const match = pathname.match(
      /^\/games\/([^/]+)\/?$/,
    );

    const game = match
      ? findGame(match[1])
      : null;

    useOrbit.getState().selectGame(
      game?.id ?? null,
    );

    usePlatform.getState().setNavigationOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!playerId || !online) return;

    if (pendingPresentations > 0) return;

    const controller = new AbortController();

    const timer = window.setTimeout(() => {
      void platformApi
        .profile(controller.signal)
        .then((profile) => {
          const state = useOrbit.getState();

          if (
            controller.signal.aborted ||
            state.jobs.length > 0 ||
            state.player?.id !== profile.identity.id ||
            state.player.revision !== profile.revision
          ) {
            return;
          }

          usePlatform.getState().setProfile(
            profile,
          );
        })
        .catch(() => {
          // Последняя подтверждённая статистика сохраняется.
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);

      controller.abort();
    };
  }, [
    playerId,
    revision,
    online,
    pendingPresentations,
  ]);

  useEffect(() => {
    if (!online || !playerId) return;

    const controller = new AbortController();

    async function refreshOverview() {
      const before = useOrbit.getState();

      if (before.jobs.length > 0) return;

      if (
        document.visibilityState !== "visible"
      ) {
        return;
      }

      try {
        const overview = await platformApi.overview(
          controller.signal,
        );

        const current = useOrbit.getState();

        if (
          controller.signal.aborted ||
          current.jobs.length > 0 ||
          current.player?.id !== playerId ||
          current.player.revision !==
            before.player?.revision
        ) {
          return;
        }

        usePlatform.getState().setOverview(
          overview,
        );
      } catch {
        // REST недоступен — Socket.IO остаётся подключённым.
      }
    }

    void refreshOverview();

    const interval = window.setInterval(
      refreshOverview,
      15000,
    );

    return () => {
      window.clearInterval(interval);

      controller.abort();
    };
  }, [online, playerId]);

  useEffect(() => {
    const existing = usePlatform.getState().profile;

    if (
      existing &&
      existing.identity.id !== playerId
    ) {
      usePlatform.getState().reset();
    }
  }, [playerId]);

  return children;
}
