"use client";

import { LobbyHero } from "./LobbyHero";

import { GameHub } from "./GameHub";

import { ActivityTable } from "./ActivityTable";

export function LobbyPage() {
  return (
    <div className="space-y-9">
      <LobbyHero />

      <GameHub />

      <section className="space-y-5">
        <div>
          <div className="eyebrow mb-2 text-orbit-emerald">
            REALTIME
          </div>

          <h2 className="platform-section-title">
            Активность платформы
          </h2>
        </div>

        <ActivityTable />
      </section>
    </div>
  );
}
