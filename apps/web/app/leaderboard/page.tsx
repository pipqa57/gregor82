import type { Metadata } from "next";

import { Trophy } from "lucide-react";

import { ActivityTable } from "@/components/lobby/ActivityTable";

export const metadata: Metadata = {
  title: "Лидерборд",
};

export default function LeaderboardPage() {
  return (
    <div className="space-y-6">
      <section className="spatial-surface overflow-hidden p-7 sm:p-10">
        <div className="absolute -right-12 -top-12 h-64 w-64 rounded-full bg-orbit-gold/10 blur-3xl" />

        <div className="relative">
          <Trophy
            size={40}

            className="mb-5 text-orbit-gold"
          />

          <div className="eyebrow mb-2">
            DEMO RANKING
          </div>

          <h1 className="platform-section-title">
            Лидерборд игроков
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-6 text-white/55">
            Рейтинг по чистому результату завершённых
            игровых раундов. Пополнения Faucet и
            симулированные боты не учитываются.
          </p>
        </div>
      </section>

      <ActivityTable leaderboardOnly />
    </div>
  );
}
