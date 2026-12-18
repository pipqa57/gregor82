"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CheckCircle2,
  CircleHelp,
  Copy,
  RefreshCw,
  ShieldCheck,
  ShieldX,
  X,
} from "lucide-react";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import {
  verifyRound,

  type BetView,
  type FairProof,
} from "@orbit/shared";

import { GAME_META } from "@/lib/games";

import { useOrbit } from "@/stores/orbit";

import { api } from "@/lib/network/api";

import {
  changeClientSeed,
} from "@/lib/network/realtime";

import {
  previousCommitment,
} from "@/lib/presentation/commitments";

import {
  visibleHistory,
} from "@/lib/presentation/timeline";

import {
  Button,
} from "@/components/ui/primitives";

type Verification =
  ReturnType<typeof verifyRound>;

function HashField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        value,
      );

      useOrbit.getState().notify(
        "Скопировано",
        "success",
      );
    } catch {
      useOrbit.getState().notify(
        "Выделите значение и скопируйте вручную",
        "info",
      );
    }
  }

  return (
    <div className="space-y-2">
      <div className="eyebrow">
        {label}
      </div>

      <div
        className={
          "flex items-start gap-3 rounded-2xl " +
          "border border-white/[0.07] " +
          "bg-black/25 p-3"
        }
      >
        <code
          className={
            "numeric min-w-0 flex-1 select-all " +
            "break-all text-xs leading-5 text-white/70"
          }
        >
          {value}
        </code>

        <button
          type="button"
          aria-label={`Скопировать ${label}`}
          onClick={() => void copy()}
          className="shrink-0 text-white/35 hover:text-white"
        >
          <Copy size={15} />
        </button>
      </div>
    </div>
  );
}

function CheckRow({
  label,
  value,
}: {
  label: string;
  value: boolean | null;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="text-sm text-white/65">
        {label}
      </span>

      {value === null ? (
        <span className="flex items-center gap-2 text-xs text-orbit-gold">
          <CircleHelp size={15} />
          Нет данных
        </span>
      ) : value ? (
        <span className="flex items-center gap-2 text-xs text-orbit-emerald">
          <CheckCircle2 size={15} />
          Совпадает
        </span>
      ) : (
        <span className="flex items-center gap-2 text-xs text-orbit-scarlet">
          <ShieldX size={15} />
          Ошибка
        </span>
      )}
    </div>
  );
}

function FairContent() {
  const player = useOrbit(
    (state) => state.player,
  );

  const crash = useOrbit(
    (state) => state.crash,
  );

  const localHistory = useOrbit(
    (state) => state.history,
  );

  const jobs = useOrbit(
    (state) => state.jobs,
  );

  const requestedRoundId = useOrbit(
    (state) => state.fairRoundId,
  );

  const close = useOrbit(
    (state) => state.closeFair,
  );

  const [roundId, setRoundId] = useState(
    requestedRoundId ?? "",
  );

  const [proof, setProof] =
    useState<FairProof | null>(null);

  const [verification, setVerification] =
    useState<Verification | null>(null);

  const [history, setHistory] =
    useState<BetView[]>([]);

  const [page, setPage] =
    useState(0);

  const [hasMore, setHasMore] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [seed, setSeed] = useState(
    player?.seed.clientSeed ?? "",
  );

  const [changingSeed, setChangingSeed] =
    useState(false);

  const requestRef = useRef(0);

  const dialog = useRef<HTMLElement>(null);

  const pageSize = 30;

  useEffect(() => {
    let cancelled = false;

    void api.history(
      pageSize,
      page * pageSize,
    )
      .then((response) => {
        if (cancelled) {
          return;
        }

        setHistory(response.items);

        setHasMore(
          response.items.length === pageSize,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setHistory([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page]);

  const mergedHistory =
    page === 0
      ? [
          ...new Map(
            [...localHistory, ...history]
              .map((bet) => [
                bet.id,
                bet,
              ]),
          ).values(),
        ]
      : history;

  const available = visibleHistory(
    mergedHistory,
    jobs,
  ).filter((bet) => {
    if (
      bet.game === "CRASH" &&
      bet.roundId === crash?.roundId &&
      crash.phase !== "CRASHED"
    ) {
      return false;
    }

    return true;
  });

  const rounds = [
    ...new Map(
      available.map((bet) => [
        bet.roundId,
        bet,
      ]),
    ).values(),
  ];

  useEffect(() => {
    const previous =
      document.activeElement;

    dialog.current?.focus();

    function handleKey(
      event: KeyboardEvent,
    ) {
      if (event.key === "Escape") {
        close();
      }

      if (event.key === "Tab") {
        const nodes =
          dialog.current?.querySelectorAll<
            HTMLElement
          >(
            "button:not(:disabled), input:not(:disabled), " +
            "select:not(:disabled), summary, [tabindex='0']",
          );

        if (!nodes || nodes.length === 0) {
          return;
        }

        const first = nodes[0];

        const last =
          nodes[nodes.length - 1];

        if (
          event.shiftKey &&
          document.activeElement === first
        ) {
          event.preventDefault();

          last.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault();

          first.focus();
        }
      }
    }

    document.addEventListener(
      "keydown",
      handleKey,
    );

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener(
        "keydown",
        handleKey,
      );

      document.body.style.overflow =
        previousOverflow;

      if (previous instanceof HTMLElement) {
        previous.focus();
      }
    };
  }, [close]);

  async function verify(
    requestedId: string,
  ) {
    if (!player) {
      return;
    }

    const id = requestedId.trim();

    if (!id) {
      setError(
        "Выберите или введите ID раунда",
      );

      return;
    }

    if (
      useOrbit.getState().jobs.some(
        (job) =>
          job.bet.roundId === id,
      )
    ) {
      setError(
        "Дождитесь окончания игровой анимации",
      );

      return;
    }

    const activeCrash =
      useOrbit.getState().crash;

    if (
      activeCrash?.roundId === id &&
      activeCrash.phase !== "CRASHED"
    ) {
      setError(
        "Server Seed будет раскрыт после завершения общего раунда",
      );

      return;
    }

    const request = ++requestRef.current;

    setLoading(true);

    setError("");

    setProof(null);

    setVerification(null);

    try {
      const result = await api.fair(id);

      if (request !== requestRef.current) {
        return;
      }

      if (result.roundId !== id) {
        throw new Error(
          "Сервер вернул другой раунд",
        );
      }

      const previous =
        previousCommitment(
          result,
          player.id,
        );

      const check = verifyRound(
        result,
        previous?.hash,
      );

      setProof(result);

      setVerification(check);
    } catch (reason) {
      if (request !== requestRef.current) {
        return;
      }

      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось проверить раунд",
      );
    } finally {
      if (request === requestRef.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (
      requestedRoundId &&
      player?.id
    ) {
      setRoundId(requestedRoundId);

      void verify(requestedRoundId);
    }

    return () => {
      requestRef.current++;
    };

    // Проверка запускается при открытии конкретного раунда,
    // а не при каждом обновлении баланса.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedRoundId, player?.id]);

  async function saveSeed() {
    const next = seed.trim();

    if (
      !/^[a-zA-Z0-9._:-]{1,64}$/.test(next)
    ) {
      setError(
        "Client Seed: 1–64 символа, латиница, цифры, . _ : -",
      );

      return;
    }

    setChangingSeed(true);

    try {
      await changeClientSeed(next);

      setError("");

      useOrbit.getState().notify(
        "Client Seed обновлён",
        "success",
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось обновить Client Seed",
      );
    } finally {
      setChangingSeed(false);
    }
  }

  return (
    <motion.section
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fair-title"
      tabIndex={-1}
      initial={{
        opacity: 0,
        scale: 0.96,
        y: 18,
      }}
      animate={{
        opacity: 1,
        scale: 1,
        y: 0,
      }}
      exit={{
        opacity: 0,
        scale: 0.97,
        y: 14,
      }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
      }}
      className={
        "glass-raised relative z-10 " +
        "max-h-[90dvh] w-full max-w-2xl " +
        "overflow-y-auto p-5 outline-none sm:p-7"
      }
    >
      <div className="mb-7 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-3">
            <ShieldCheck
              size={24}
              className="text-orbit-emerald"
            />

            <h2
              id="fair-title"
              className="text-xl font-medium tracking-tight"
            >
              Provably Fair
            </h2>
          </div>

          <p className="mt-2 text-xs text-white/40">
            Локальная проверка HMAC-SHA256
          </p>
        </div>

        <Button
          aria-label="Закрыть проверку"
          variant="ghost"
          className="!p-2"
          onClick={close}
        >
          <X size={20} />
        </Button>
      </div>

      <div className="space-y-7">
        {player && (
          <section className="space-y-4">
            <div className="flex justify-between gap-3">
              <h3 className="font-medium">
                Следующий персональный раунд
              </h3>

              <span className="numeric text-xs text-white/40">
                Nonce {player.seed.nonce}
              </span>
            </div>

            <HashField
              label="Server Seed Hash"
              value={player.seed.commitment}
            />

            <div className="space-y-2">
              <div className="eyebrow">
                Client Seed
              </div>

              <div className="flex gap-2">
                <input
                  value={seed}
                  aria-label="Client Seed"
                  maxLength={64}
                  className="field numeric min-w-0 text-xs"
                  onChange={(event) => {
                    setSeed(
                      event.target.value,
                    );
                  }}
                />

                <Button
                  aria-label="Создать Client Seed"
                  className="!px-3"
                  onClick={() => {
                    const bytes =
                      crypto.getRandomValues(
                        new Uint8Array(16),
                      );

                    setSeed(
                      Array.from(
                        bytes,

                        (byte) =>
                          byte
                            .toString(16)
                            .padStart(2, "0"),
                      ).join(""),
                    );
                  }}
                >
                  <RefreshCw size={17} />
                </Button>
              </div>

              <Button
                disabled={
                  changingSeed ||
                  seed.trim() ===
                    player.seed.clientSeed
                }
                onClick={() => {
                  void saveSeed();
                }}
                className="w-full"
              >
                Сохранить Client Seed
              </Button>
            </div>
          </section>
        )}

        {crash && (
          <section className="space-y-3 border-t border-white/[0.07] pt-6">
            <h3 className="font-medium">
              Общий раунд Rocket
            </h3>

            <HashField
              label="Публичный commitment"
              value={crash.seed.commitment}
            />

            <p className="text-xs leading-5 text-white/40">
              Участники общего раунда используют
              одинаковый публичный Client Seed.
              Изменение персонального Client Seed
              на Rocket не влияет.
            </p>
          </section>
        )}

        <section className="space-y-4 border-t border-white/[0.07] pt-6">
          <h3 className="font-medium">
            Проверить завершённый раунд
          </h3>

          <select
            aria-label="История раундов"
            className="field text-sm"
            value={
              rounds.some(
                (bet) =>
                  bet.roundId === roundId,
              )
                ? roundId
                : ""
            }
            onChange={(event) => {
              setRoundId(
                event.target.value,
              );

              setProof(null);
              setVerification(null);
            }}
          >
            <option value="">
              Выберите раунд
            </option>

            {rounds.map((bet) => (
              <option
                key={bet.roundId}
                value={bet.roundId}
              >
                {GAME_META[bet.game].title}
                {" · "}
                {new Date(
                  bet.settledAt ??
                    bet.createdAt,
                ).toLocaleString("ru-RU")}
                {" · "}
                {bet.roundId.slice(0, 8)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-3">
            <Button
              disabled={page === 0}
              className="!min-h-9 !py-2"
              onClick={() => {
                setPage(
                  (current) =>
                    Math.max(0, current - 1),
                );
              }}
            >
              Назад
            </Button>

            <span className="numeric text-xs text-white/35">
              {page + 1}
            </span>

            <Button
              disabled={!hasMore}
              className="!min-h-9 !py-2"
              onClick={() => {
                setPage(
                  (current) => current + 1,
                );
              }}
            >
              Далее
            </Button>
          </div>

          <input
            value={roundId}
            aria-label="ID завершённого раунда"
            placeholder="ID раунда"
            className="field numeric text-xs"
            onChange={(event) => {
              requestRef.current++;

              setLoading(false);

              setRoundId(
                event.target.value,
              );

              setProof(null);
              setVerification(null);
            }}
          />

          <Button
            variant="primary"
            disabled={
              !roundId.trim() ||
              loading ||
              !player
            }
            onClick={() => {
              void verify(roundId);
            }}
            className="w-full"
          >
            <ShieldCheck size={18} />

            {loading
              ? "Вычисление…"
              : "Проверить локально"}
          </Button>
        </section>

        {error && (
          <div
            role="alert"
            className={
              "rounded-2xl border border-orbit-scarlet/20 " +
              "bg-orbit-scarlet/[0.06] p-4 " +
              "text-sm text-orbit-scarlet"
            }
          >
            {error}
          </div>
        )}

        {proof && verification && (
          <section className="space-y-5">
            <div
              className={[
                "rounded-2xl border p-4",

                !verification.valid
                  ? "border-orbit-scarlet/20 bg-orbit-scarlet/[0.05]"
                  : verification.priorCommitmentMatches === true
                    ? "border-orbit-emerald/20 bg-orbit-emerald/[0.05]"
                    : "border-orbit-gold/20 bg-orbit-gold/[0.05]",
              ].join(" ")}
            >
              <h3 className="mb-3 text-sm font-medium">
                {!verification.valid
                  ? "Обнаружено несовпадение"
                  : verification.priorCommitmentMatches === true
                    ? "Результат подтверждён"
                    : "Расчёт совпадает, предварительный хеш отсутствует"}
              </h3>

              <CheckRow
                label="SHA-256 Server Seed"
                value={verification.hashMatches}
              />

              <CheckRow
                label="Предварительный commitment"
                value={
                  verification.priorCommitmentMatches
                }
              />

              <CheckRow
                label="Пересчитанный результат"
                value={
                  verification.resultMatches
                }
              />

              {verification.error && (
                <p className="mt-3 text-xs text-orbit-scarlet">
                  {verification.error}
                </p>
              )}
            </div>

            <HashField
              label="Раскрытый Server Seed"
              value={proof.serverSeed}
            />

            <HashField
              label="Client Seed"
              value={proof.clientSeed}
            />

            <HashField
              label="Server Seed Hash"
              value={proof.commitment}
            />

            <div className="grid grid-cols-2 gap-3">
              <div className="glass-raised p-4">
                <div className="eyebrow">
                  Nonce
                </div>

                <div className="numeric mt-2">
                  {proof.nonce}
                </div>
              </div>

              <div className="glass-raised p-4">
                <div className="eyebrow">
                  Версия
                </div>

                <div className="numeric mt-2 break-all text-xs">
                  {proof.version}
                </div>
              </div>
            </div>

            <details className="glass-raised p-4">
              <summary className="cursor-pointer text-sm">
                Входные параметры
              </summary>

              <pre
                className={
                  "numeric mt-4 overflow-x-auto " +
                  "whitespace-pre-wrap break-all " +
                  "text-xs text-white/55"
                }
              >
                {JSON.stringify(
                  proof.input,
                  null,
                  2,
                )}
              </pre>
            </details>

            <details className="glass-raised p-4">
              <summary className="cursor-pointer text-sm">
                Серверный результат
              </summary>

              <pre
                className={
                  "numeric mt-4 overflow-x-auto " +
                  "whitespace-pre-wrap break-all " +
                  "text-xs text-white/55"
                }
              >
                {JSON.stringify(
                  proof.result,
                  null,
                  2,
                )}
              </pre>
            </details>

            <details className="glass-raised p-4">
              <summary className="cursor-pointer text-sm">
                Независимо вычисленный результат
              </summary>

              <pre
                className={
                  "numeric mt-4 overflow-x-auto " +
                  "whitespace-pre-wrap break-all " +
                  "text-xs text-orbit-emerald"
                }
              >
                {JSON.stringify(
                  verification.computed,
                  null,
                  2,
                )}
              </pre>
            </details>
          </section>
        )}

        <p className="text-xs leading-5 text-white/35">
          Проверка подтверждает соответствие раскрытого
          Server Seed предварительному хешу и математике
          результата. Она не доказывает независимость
          выбора неопубликованных серверных seed.
          Для Mines отдельно не подтверждается
          последовательность действий пользователя.
        </p>
      </div>
    </motion.section>
  );
}

export function FairInspector() {
  const open = useOrbit(
    (state) => state.fairOpen,
  );

  const close = useOrbit(
    (state) => state.closeFair,
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className={
            "fixed inset-0 z-[80] grid " +
            "place-items-center p-3 sm:p-6"
          }
        >
          <button
            type="button"
            aria-label="Закрыть окно Provably Fair"
            onClick={close}
            className={
              "absolute inset-0 bg-black/70 " +
              "backdrop-blur-lg"
            }
          />

          <FairContent />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
