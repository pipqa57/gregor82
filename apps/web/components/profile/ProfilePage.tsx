"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  Copy,
  ShieldCheck,
} from "lucide-react";

import {
  AVATARS,

  formatCredits,
  formatMultiplier,

  type AvatarId,
  type Game,
  type ProfileHistoryPage,
  type LedgerPage,
} from "@orbit/shared";

import { useOrbit } from "@/stores/orbit";

import { usePlatform } from "@/stores/platform";

import { platformApi } from "@/lib/platform/api";

import {
  GAME_CATALOG,
  PLATFORM_GAMES,
} from "@/lib/platform/catalog";

import { getVipProgress } from "@/lib/platform/vip";

import {
  changeClientSeed,
  refreshRealtime,
} from "@/lib/network/realtime";

import { PlayerAvatar } from "@/components/platform/PlayerAvatar";

import { Button } from "@/components/ui/primitives";

const PAGE_SIZE = 15;

type HistoryMode = "BETS" | "LEDGER";

function Metric({
  label,

  value,

  color = "#ffffff",
}: {
  label: string;

  value: string;

  color?: string;
}) {
  return (
    <div className="spatial-surface min-w-0 p-5">
      <div className="text-xs text-white/45">
        {label}
      </div>

      <div
        className="numeric mt-3 break-words text-xl font-semibold tracking-tight"
        style={{ color }}
      >
        {value}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const profile = usePlatform(
    (state) => state.profile,
  );

  const player = useOrbit(
    (state) => state.player,
  );

  const online = useOrbit(
    (state) => state.connection === "ONLINE",
  );

  const pending = useOrbit(
    (state) => state.jobs.length,
  );

  const [name, setName] = useState("");

  const [avatar, setAvatar] =
    useState<AvatarId>("ORBIT");

  const [seed, setSeed] = useState("");

  const [saving, setSaving] = useState(false);

  const [changingSeed, setChangingSeed] =
    useState(false);

  const [mode, setMode] =
    useState<HistoryMode>("BETS");

  const [filter, setFilter] =
    useState<Game | "ALL">("ALL");

  const [page, setPage] = useState(0);

  const [history, setHistory] =
    useState<ProfileHistoryPage | null>(null);

  const [ledger, setLedger] =
    useState<LedgerPage | null>(null);

  const [loadingHistory, setLoadingHistory] =
    useState(false);

  const [error, setError] = useState("");

  const identityName = profile?.identity.name;

  const identityAvatar = profile?.identity.avatar;

  useEffect(() => {
    if (identityName) {
      setName(identityName);
    }

    if (identityAvatar) {
      setAvatar(identityAvatar);
    }
  }, [identityName, identityAvatar]);

  useEffect(() => {
    setSeed(player?.seed.clientSeed ?? "");
  }, [player?.seed.clientSeed]);

  useEffect(() => {
    if (
      !online ||
      !player ||
      pending > 0
    ) {
      return;
    }

    const controller = new AbortController();

    const revision = player.revision;

    const userId = player.id;

    setLoadingHistory(true);

    setError("");

    const settings = {
      limit: PAGE_SIZE,

      offset: page * PAGE_SIZE,

      game:
        filter === "ALL"
          ? undefined
          : filter,
    };

    async function load() {
      try {
        if (mode === "BETS") {
          const data = await platformApi.history(
            settings,

            controller.signal,
          );

          const state = useOrbit.getState();

          if (
            controller.signal.aborted ||
            state.jobs.length > 0 ||
            state.player?.id !== userId ||
            state.player.revision !== revision
          ) {
            return;
          }

          setHistory(data);
        } else {
          const data = await platformApi.ledger(
            settings,

            controller.signal,
          );

          const state = useOrbit.getState();

          if (
            controller.signal.aborted ||
            state.jobs.length > 0 ||
            state.player?.id !== userId ||
            state.player.revision !== revision
          ) {
            return;
          }

          setLedger(data);
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить историю",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingHistory(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [
    online,
    player?.id,
    player?.revision,
    pending,
    filter,
    mode,
    page,
  ]);

  async function saveProfile() {
    if (saving || !profile) return;

    setSaving(true);

    try {
      const identity =
        await platformApi.updateIdentity({
          name: name.trim(),

          avatar,
        });

      const current = usePlatform.getState().profile;

      if (current?.identity.id === identity.id) {
        usePlatform.getState().setProfile({
          ...current,

          identity,
        });
      }

      refreshRealtime();

      useOrbit.getState().notify(
        "Профиль обновлён",

        "success",
      );
    } catch (reason) {
      useOrbit.getState().notify(
        reason instanceof Error
          ? reason.message
          : "Ошибка сохранения",

        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateSeed() {
    if (changingSeed || !online) return;

    setChangingSeed(true);

    try {
      await changeClientSeed(seed.trim());

      useOrbit.getState().notify(
        "Client Seed обновлён",

        "success",
      );
    } catch (reason) {
      useOrbit.getState().notify(
        reason instanceof Error
          ? reason.message
          : "Не удалось изменить Client Seed",

        "error",
      );
    } finally {
      setChangingSeed(false);
    }
  }

  async function copyCommitment() {
    if (!player) return;

    try {
      await navigator.clipboard.writeText(
        player.seed.commitment,
      );

      useOrbit.getState().notify(
        "Хэш скопирован",

        "success",
      );
    } catch {
      useOrbit.getState().notify(
        "Скопируйте хэш вручную",

        "info",
      );
    }
  }

  const statistics = profile?.statistics;

  const vip = getVipProgress(
    statistics?.totalWagered ?? 0,
  );

  const total = mode === "BETS"
    ? history?.total ?? 0
    : ledger?.total ?? 0;

  const pages = Math.max(
    1,

    Math.ceil(total / PAGE_SIZE),
  );

  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow mb-2 text-orbit-cyan">
          PERSONAL SPACE
        </div>

        <h1 className="platform-section-title">
          Профиль и аналитика
        </h1>
      </div>

      {pending > 0 && (
        <div className="rounded-2xl border border-orbit-cyan/15 bg-orbit-cyan/5 p-4 text-sm text-orbit-cyan">
          Есть незавершённые игровые анимации.
          Статистика и история обновятся после их завершения.
        </div>
      )}

      <section className="spatial-surface grid gap-8 p-6 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="flex items-center gap-5">
            <PlayerAvatar
              avatar={avatar}

              size={84}
            />

            <div className="min-w-0 flex-1">
              <label
                htmlFor="profile-name"
                className="platform-label"
              >
                Имя игрока
              </label>

              <input
                id="profile-name"

                data-testid="profile-name"

                className="platform-field"

                value={name}

                minLength={3}

                maxLength={24}

                onChange={(event) =>
                  setName(event.target.value)
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {AVATARS.map((item) => (
              <button
                key={item}

                type="button"

                title={item}

                aria-label={`Аватар ${item}`}

                aria-pressed={avatar === item}

                className={`rounded-full p-1 transition ${
                  avatar === item
                    ? "ring-2 ring-orbit-cyan"
                    : "opacity-65 hover:opacity-100"
                }`}

                onClick={() => setAvatar(item)}
              >
                <PlayerAvatar
                  avatar={item}

                  size={42}
                />
              </button>
            ))}
          </div>

          <Button
            variant="primary"

            data-testid="profile-save"

            disabled={
              !online ||
              !profile ||
              saving ||
              name.trim().length < 3
            }

            onClick={() => void saveProfile()}
          >
            {saving
              ? "Сохранение…"
              : "Сохранить профиль"}
          </Button>
        </div>

        <div className="flex flex-col justify-center space-y-5">
          <div>
            <div className="eyebrow">
              VIP STATUS
            </div>

            <div
              className="mt-2 text-3xl font-semibold tracking-tight"
              style={{
                color: vip.current.color,
              }}
            >
              {vip.current.name}
            </div>

            <div className="numeric mt-1 text-xs text-white/45">
              Уровень {vip.current.level}
            </div>
          </div>

          <div>
            <div
              role="progressbar"

              aria-label="VIP-прогресс"

              aria-valuemin={0}

              aria-valuemax={100}

              aria-valuenow={
                Math.round(vip.progress * 100)
              }

              className="h-2.5 overflow-hidden rounded-full bg-white/[0.08]"
            >
              <div
                className="h-full rounded-full transition-[width] duration-500"

                style={{
                  width: `${vip.progress * 100}%`,

                  background:
                    `linear-gradient(90deg, ${vip.current.color}, #ffffff)`,

                  boxShadow:
                    `0 0 18px ${vip.current.color}`,
                }}
              />
            </div>

            <div className="mt-3 flex justify-between gap-3 text-xs text-white/50">
              <span>
                {vip.next
                  ? `Следующий: ${vip.next.name}`
                  : "Максимальный уровень"}
              </span>

              <span className="numeric">
                {(vip.progress * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          <p className="text-xs leading-5 text-white/40">
            Уровень рассчитывается по обороту завершённых
            ставок и не влияет на результаты игр.
          </p>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Metric
          label="Всего поставлено"

          value={
            statistics
              ? formatCredits(
                  statistics.totalWagered,
                )
              : "—"
          }
        />

        <Metric
          label="Чистый профит"

          value={
            statistics
              ? formatCredits(
                  statistics.netProfit,
                )
              : "—"
          }

          color={
            (statistics?.netProfit ?? 0) >= 0
              ? "#46F2AD"
              : "#FF718D"
          }
        />

        <Metric
          label="Процент побед"

          value={
            statistics
              ? `${(
                  statistics.winRate * 100
                ).toFixed(2)}%`
              : "—"
          }
        />

        <Metric
          label="Любимая игра"

          value={
            statistics?.favoriteGame
              ? GAME_CATALOG[
                  statistics.favoriteGame
                ].name
              : "—"
          }

          color="#B681FF"
        />

        <Metric
          label="Макс. множитель"

          value={
            statistics?.biggestMultiplier
              ? formatMultiplier(
                  statistics.biggestMultiplier,
                )
              : "—"
          }

          color="#FFD28A"
        />
      </section>

      <section className="spatial-surface space-y-5 p-6">
        <div className="flex items-center gap-3">
          <ShieldCheck
            size={22}

            className="text-orbit-emerald"
          />

          <h2 className="text-xl font-semibold">
            Provably Fair
          </h2>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <label
              htmlFor="profile-client-seed"

              className="platform-label"
            >
              Client Seed
            </label>

            <div className="flex gap-2">
              <input
                id="profile-client-seed"

                className="platform-field numeric min-w-0 text-sm"

                value={seed}

                maxLength={64}

                onChange={(event) =>
                  setSeed(event.target.value)
                }
              />

              <Button
                variant="default"

                disabled={
                  !online ||
                  changingSeed ||
                  pending > 0 ||
                  !/^[a-zA-Z0-9._:-]{1,64}$/
                    .test(seed.trim())
                }

                onClick={() => void updateSeed()}
              >
                Изменить
              </Button>
            </div>
          </div>

          <div>
            <div className="platform-label">
              Server Seed Hash
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              <code className="numeric min-w-0 flex-1 break-all text-xs text-orbit-cyan">
                {player?.seed.commitment ?? "—"}
              </code>

              <button
                type="button"

                aria-label="Скопировать хэш"

                onClick={() => void copyCommitment()}
              >
                <Copy size={17} />
              </button>
            </div>
          </div>
        </div>

        <div className="numeric text-xs text-white/45">
          Nonce: {player?.seed.nonce ?? "—"}
        </div>
      </section>

      <section className="spatial-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="flex flex-wrap gap-2">
            <Button
              variant={
                mode === "BETS"
                  ? "primary"
                  : "ghost"
              }

              onClick={() => {
                setMode("BETS");

                setPage(0);

                setHistory(null);
              }}
            >
              История ставок
            </Button>

            <Button
              variant={
                mode === "LEDGER"
                  ? "primary"
                  : "ghost"
              }

              onClick={() => {
                setMode("LEDGER");

                setPage(0);

                setLedger(null);
              }}
            >
              Транзакции
            </Button>
          </div>

          <select
            className="platform-field max-w-52"

            aria-label="Фильтр по игре"

            value={filter}

            onChange={(event) => {
              setFilter(
                event.target.value as Game | "ALL",
              );

              setPage(0);

              setHistory(null);

              setLedger(null);
            }}
          >
            <option value="ALL">
              Все игры
            </option>

            {PLATFORM_GAMES.map((game) => (
              <option
                key={game.id}

                value={game.id}
              >
                {game.name}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="p-5 text-sm text-orbit-scarlet">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          {mode === "BETS" ? (
            <table className="platform-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Игра</th>
                  <th>Ставка</th>
                  <th>Множитель</th>
                  <th>Выплата</th>
                  <th>Профит</th>
                  <th>Честность</th>
                </tr>
              </thead>

              <tbody>
                {history?.items.map((bet) => {
                  const profit =
                    bet.payout - bet.stake;

                  return (
                    <tr key={bet.id}>
                      <td className="text-white/45">
                        {new Date(
                          bet.createdAt,
                        ).toLocaleString("ru-RU")}
                      </td>

                      <td>
                        {GAME_CATALOG[bet.game].name}
                      </td>

                      <td className="numeric">
                        {formatCredits(bet.stake)}
                      </td>

                      <td className="numeric">
                        {formatMultiplier(
                          bet.multiplier,
                        )}
                      </td>

                      <td className="numeric">
                        {formatCredits(bet.payout)}
                      </td>

                      <td
                        className={`numeric ${
                          profit >= 0
                            ? "text-orbit-emerald"
                            : "text-orbit-scarlet"
                        }`}
                      >
                        {profit > 0 ? "+" : ""}

                        {formatCredits(profit)}
                      </td>

                      <td>
                        <Button
                          variant="ghost"

                          disabled={
                            bet.game === "CRASH" &&
                            bet.result === null
                          }

                          onClick={() =>
                            useOrbit.getState().openFair(
                              bet.roundId,
                            )
                          }
                        >
                          <ShieldCheck size={15} />

                          {bet.game === "CRASH" &&
                          bet.result === null
                            ? "После падения"
                            : "Проверить"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="platform-table">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Операция</th>
                  <th>Изменение</th>
                  <th>Баланс после</th>
                </tr>
              </thead>

              <tbody>
                {ledger?.items.map((item) => (
                  <tr key={item.id}>
                    <td className="text-white/45">
                      {new Date(
                        item.createdAt,
                      ).toLocaleString("ru-RU")}
                    </td>

                    <td>{item.kind}</td>

                    <td
                      className={`numeric ${
                        item.delta >= 0
                          ? "text-orbit-emerald"
                          : "text-orbit-scarlet"
                      }`}
                    >
                      {item.delta > 0 ? "+" : ""}

                      {formatCredits(item.delta)}
                    </td>

                    <td className="numeric">
                      {formatCredits(item.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!total && !loadingHistory && (
          <div className="p-6 text-center text-sm text-white/40">
            Нет записей для отображения
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] p-4">
          <Button
            variant="ghost"

            disabled={
              page === 0 ||
              loadingHistory ||
              pending > 0
            }

            onClick={() =>
              setPage((value) => value - 1)
            }
          >
            Назад
          </Button>

          <span className="numeric text-sm text-white/45">
            {loadingHistory
              ? "Загрузка…"
              : `${page + 1} / ${pages}`}
          </span>

          <Button
            variant="ghost"

            disabled={
              page + 1 >= pages ||
              loadingHistory ||
              pending > 0
            }

            onClick={() =>
              setPage((value) => value + 1)
            }
          >
            Далее
          </Button>
        </div>
      </section>
    </div>
  );
}
