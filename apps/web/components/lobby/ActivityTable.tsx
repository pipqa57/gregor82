"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  formatCredits,
  formatMultiplier,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

import { usePlatform } from "@/stores/platform";

import { GAME_CATALOG } from "@/lib/platform/catalog";

import { Button } from "@/components/ui/primitives";

import { PlayerAvatar } from "@/components/platform/PlayerAvatar";

type ActivityTab =
  | "ALL"
  | "BIG"
  | "TOP";

const TABS = [
  {
    key: "ALL",
    label: "Последние ставки",
  },

  {
    key: "BIG",
    label: "Крупные заносы",
  },

  {
    key: "TOP",
    label: "Топ игроков",
  },
] as const;

export function ActivityTable({
  leaderboardOnly = false,
}: {
  leaderboardOnly?: boolean;
}) {
  const [tab, setTab] = useState<ActivityTab>(
    leaderboardOnly ? "TOP" : "ALL",
  );

  const feed = useOrbit(
    (state) => state.feed,
  );

  const overview = usePlatform(
    (state) => state.overview,
  );

  const visible = useMemo(() => {
    if (tab === "BIG") {
      return feed.filter(
        (item) =>
          item.payout > item.stake &&
          (
            item.multiplier >= 50000 ||
            item.payout >= 100000
          ),
      );
    }

    return feed;
  }, [feed, tab]);

  return (
    <section className="spatial-surface overflow-hidden">
      {!leaderboardOnly && (
        <div className="flex flex-wrap gap-2 p-4">
          {TABS.map((item) => (
            <Button
              key={item.key}

              variant={
                tab === item.key
                  ? "primary"
                  : "ghost"
              }

              onClick={() => setTab(item.key)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}

      <div className="overflow-x-auto">
        {tab === "TOP" ? (
          <table className="platform-table">
            <thead>
              <tr>
                <th>Место</th>

                <th>Игрок</th>

                <th>Раундов</th>

                <th>Оборот</th>

                <th>Макс. множитель</th>

                <th>Чистый профит</th>
              </tr>
            </thead>

            <tbody>
              {overview?.leaderboard.map(
                (item, index) => (
                  <tr key={item.player.id}>
                    <td className="numeric">
                      #{index + 1}
                    </td>

                    <td>
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          avatar={item.player.avatar}

                          size={30}
                        />

                        {item.player.name}
                      </div>
                    </td>

                    <td className="numeric">
                      {item.settledBets}
                    </td>

                    <td className="numeric">
                      {formatCredits(item.totalWagered)}
                    </td>

                    <td className="numeric text-orbit-cyan">
                      {formatMultiplier(
                        item.biggestMultiplier,
                      )}
                    </td>

                    <td
                      className={`numeric ${
                        item.netProfit >= 0
                          ? "text-orbit-emerald"
                          : "text-orbit-scarlet"
                      }`}
                    >
                      {item.netProfit > 0 ? "+" : ""}

                      {formatCredits(item.netProfit)}
                    </td>
                  </tr>
                ),
              )}

              {!overview?.leaderboard.length && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center text-white/40"
                  >
                    Рейтинг появится после завершённых ставок
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="platform-table">
            <thead>
              <tr>
                <th>Игра</th>

                <th>Игрок</th>

                <th>Время</th>

                <th>Ставка</th>

                <th>Множитель</th>

                <th>Выплата</th>
              </tr>
            </thead>

            <tbody>
              {visible.slice(0, 30).map((item) => {
                const game = GAME_CATALOG[item.game];

                const Icon = game.icon;

                return (
                  <tr key={item.id}>
                    <td>
                      <div className="flex items-center gap-2">
                        <Icon
                          size={17}
                          style={{
                            color: game.accent,
                          }}
                        />

                        {game.name}
                      </div>
                    </td>

                    <td>
                      {item.name}

                      {item.isBot && (
                        <span className="ml-2 text-[10px] text-white/35">
                          BOT
                        </span>
                      )}
                    </td>

                    <td className="numeric text-white/40">
                      {new Date(
                        item.time,
                      ).toLocaleTimeString("ru-RU")}
                    </td>

                    <td className="numeric">
                      {formatCredits(item.stake)}
                    </td>

                    <td className="numeric">
                      {formatMultiplier(
                        item.multiplier,
                      )}
                    </td>

                    <td
                      className={`numeric ${
                        item.payout > item.stake
                          ? "text-orbit-emerald"
                          : "text-white/45"
                      }`}
                    >
                      {formatCredits(item.payout)}
                    </td>
                  </tr>
                );
              })}

              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center text-white/40"
                  >
                    Ожидаем новые результаты
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
