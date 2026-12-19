"use client";

import type { ReactNode } from "react";

import { useOrbit } from "@/stores/orbit";

import { AmbientBacklight } from "@/components/shell/AmbientBacklight";

import { ConnectionStatus } from "@/components/shell/ConnectionStatus";

import { LivePanel } from "@/components/live/LivePanel";

import { FairInspector } from "@/components/fair/FairInspector";

import { Notifications } from "@/components/ui/Notifications";

import { PlatformHud } from "./PlatformHud";

import { PlatformDock } from "./PlatformDock";

import { FaucetDialog } from "./FaucetDialog";

export function PlatformShell({
  children,
}: {
  children: ReactNode;
}) {
  const liveOpen = useOrbit(
    (state) => state.liveOpen,
  );

  const connection = useOrbit(
    (state) => state.connection,
  );

  return (
    <div
      className="orbit-platform"
      data-testid="orbit-app"
      data-connection={connection}
    >
      <div className="orbit-platform-bg" />

      <AmbientBacklight />

      <div
        className="orbit-grain"
        aria-hidden="true"
      />

      <PlatformHud />

      <PlatformDock />

      <main
        className="platform-content"
        data-live={liveOpen}
      >
        <div className="platform-container">
          <ConnectionStatus />

          {children}
        </div>
      </main>

      <LivePanel />

      <FaucetDialog />

      <FairInspector />

      <Notifications />
    </div>
  );
}
