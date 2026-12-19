"use client";

import {
  useMemo,
  useState,
} from "react";

import {
  Fingerprint,
  ShieldCheck,
} from "lucide-react";

import type {
  Game,
  PlinkoRows,
  Risk,
  WheelSize,
} from "@orbit/shared";

import {
  calculateFairOutcome,

  type FairCalculatorInput,
} from "@/lib/platform/fairCalculator";

import { PLATFORM_GAMES } from "@/lib/platform/catalog";

import { useOrbit } from "@/stores/orbit";

import { Button } from "@/components/ui/primitives";

const INITIAL_INPUT: FairCalculatorInput = {
  serverSeed: "",

  clientSeed: "orbit-demo",

  nonce: 0,

  game: "DICE",

  rows: 12,

  risk: "MEDIUM",

  wheelSize: 24,

  mines: 3,

  direction: "OVER",

  threshold: 7,

  rouletteNumber: 17,

  count: 1,

  amount: 1000,
};

export function FairnessPage() {
  const [input, setInput] =
    useState<FairCalculatorInput>(INITIAL_INPUT);

  const [expectedHash, setExpectedHash] =
    useState("");

  const [roundId, setRoundId] = useState("");

  const playerSeed = useOrbit(
    (state) => state.player?.seed,
  );

  const jobs = useOrbit(
    (state) => state.jobs,
  );

  function update<K extends keyof FairCalculatorInput>(
    key: K,

    value: FairCalculatorInput[K],
  ) {
    setInput((current) => ({
      ...current,

      [key]: value,
    }));
  }

  const evaluation = useMemo(() => {
    if (!input.serverSeed.trim()) {
      return {
        data: null,

        error: "",
      };
    }

    try {
      return {
        data: calculateFairOutcome(input),

        error: "",
      };
    } catch (reason) {
      return {
        data: null,

        error:
          reason instanceof Error
            ? reason.message
            : "Ошибка вычисления",
      };
    }
  }, [input]);

  const hashMatches =
    evaluation.data &&
    expectedHash.trim()
      ? evaluation.data.commitment ===
        expectedHash.trim().toLowerCase()
      : null;

  function verifyRound() {
    const value = roundId.trim();

    if (!value) {
      useOrbit.getState().openFair();

      return;
    }

    const pending = jobs.some(
      (job) => job.bet.roundId === value,
    );

    if (pending) {
      useOrbit.getState().notify(
        "Дождитесь завершения анимации раунда.",

        "info",
      );

      return;
    }

    useOrbit.getState().openFair(value);
  }

  function generateExample() {
    const bytes = new Uint8Array(32);

    crypto.getRandomValues(bytes);

    const seed = Array.from(
      bytes,

      (value) =>
        value.toString(16).padStart(2, "0"),
    ).join("");

    update("serverSeed", seed);

    setExpectedHash("");
  }

  return (
    <div className="space-y-6">
      <section className="spatial-surface relative overflow-hidden p-7 sm:p-10">
        <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-orbit-emerald/10 blur-3xl" />

        <div className="relative max-w-3xl">
          <ShieldCheck
            size={43}

            className="mb-5 text-orbit-emerald"
          />

          <div className="eyebrow mb-3 text-orbit-emerald">
            TRANSPARENCY CENTER
          </div>

          <h1 className="platform-section-title">
            Provably Fair
          </h1>

          <p className="mt-4 text-sm leading-7 text-white/60">
            Результат каждого раунда можно воспроизвести
            после раскрытия серверного сида.
            Для расчёта используется HMAC-SHA256,
            клиентский сид, номер раунда и идентификатор игры.
          </p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {[
          {
            number: "01",

            title: "До ставки",

            description:
              "Сохраняется SHA-256 хэш Server Seed. Сам Server Seed остаётся скрытым.",
          },

          {
            number: "02",

            title: "Расчёт результата",

            description:
              "HMAC-SHA256 формирует последовательность байтов из идентификатора игры, Client Seed и Nonce.",
          },

          {
            number: "03",

            title: "После раунда",

            description:
              "Раскрытый Server Seed позволяет сверить предварительный хэш и независимо воспроизвести игровой результат.",
          },
        ].map((item) => (
          <div
            key={item.number}

            className="spatial-surface p-6"
          >
            <div className="numeric mb-4 text-orbit-cyan">
              {item.number}
            </div>

            <h2 className="font-semibold">
              {item.title}
            </h2>

            <p className="mt-3 text-sm leading-6 text-white/50">
              {item.description}
            </p>
          </div>
        ))}
      </section>

      <section className="spatial-surface space-y-5 p-6">
        <h2 className="text-xl font-semibold">
          Проверить существующий раунд
        </h2>

        <div className="flex flex-wrap gap-3">
          <input
            className="platform-field numeric min-w-0 flex-1 text-sm"

            aria-label="Идентификатор раунда"

            placeholder="Round ID"

            value={roundId}

            onChange={(event) =>
              setRoundId(event.target.value)
            }
          />

          <Button
            variant="primary"

            data-testid="fair-open"

            onClick={verifyRound}
          >
            <ShieldCheck size={17} />

            Проверить
          </Button>
        </div>

        <p className="text-xs leading-5 text-white/45">
          Оставьте поле пустым, чтобы выбрать раунд
          из своей опубликованной истории.
        </p>
      </section>

      <section className="grid items-start gap-5 xl:grid-cols-2">
        <div className="spatial-surface space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">
              Калькулятор
            </h2>

            <Button
              variant="ghost"

              onClick={generateExample}
            >
              Пример seed
            </Button>
          </div>

          <div>
            <label
              htmlFor="fair-game"

              className="platform-label"
            >
              Игра
            </label>

            <select
              id="fair-game"

              className="platform-field"

              value={input.game}

              onChange={(event) => {
                const game = event.target.value as Game;

                setInput((current) => ({
                  ...current,

                  game,

                  clientSeed:
                    game === "CRASH"
                      ? "ORBIT-GLOBAL-CRASH-V1"
                      : current.game === "CRASH"
                        ? "orbit-demo"
                        : current.clientSeed,
                }));
              }}
            >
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

          <div>
            <label
              htmlFor="fair-server-seed"

              className="platform-label"
            >
              Раскрытый Server Seed
            </label>

            <textarea
              id="fair-server-seed"

              data-testid="fair-server-seed"

              className="platform-field numeric resize-y text-xs"

              rows={3}

              spellCheck={false}

              value={input.serverSeed}

              placeholder="64 hex-символа"

              onChange={(event) =>
                update(
                  "serverSeed",

                  event.target.value,
                )
              }
            />
          </div>

          <div>
            <label
              htmlFor="fair-client-seed"

              className="platform-label"
            >
              Client Seed
            </label>

            <input
              id="fair-client-seed"

              className="platform-field numeric text-sm"

              value={input.clientSeed}

              onChange={(event) =>
                update(
                  "clientSeed",

                  event.target.value,
                )
              }
            />
          </div>

          <div>
            <label
              htmlFor="fair-nonce"

              className="platform-label"
            >
              Nonce
            </label>

            <input
              id="fair-nonce"

              className="platform-field numeric"

              type="number"

              min={0}

              step={1}

              value={input.nonce}

              onChange={(event) =>
                update(
                  "nonce",

                  Number(event.target.value),
                )
              }
            />
          </div>

          {input.game === "DICE" && (
            <div className="grid grid-cols-2 gap-3">
              <select
                aria-label="Условие Dice"

                className="platform-field"

                value={input.direction}

                onChange={(event) => {
                  const direction =
                    event.target.value as
                      "OVER" | "UNDER";

                  setInput((current) => ({
                    ...current,

                    direction,

                    threshold:
                      direction === "OVER"
                        ? Math.min(11, current.threshold)
                        : Math.max(3, current.threshold),
                  }));
                }}
              >
                <option value="OVER">
                  Больше
                </option>

                <option value="UNDER">
                  Меньше
                </option>
              </select>

              <input
                type="number"

                aria-label="Порог Dice"

                className="platform-field numeric"

                min={input.direction === "OVER" ? 2 : 3}

                max={input.direction === "OVER" ? 11 : 12}

                value={input.threshold}

                onChange={(event) =>
                  update(
                    "threshold",

                    Number(event.target.value),
                  )
                }
              />
            </div>
          )}

          {input.game === "MINES" && (
            <div>
              <label className="platform-label">
                Количество мин
              </label>

              <input
                type="number"

                className="platform-field numeric"

                min={1}

                max={24}

                value={input.mines}

                onChange={(event) =>
                  update(
                    "mines",

                    Number(event.target.value),
                  )
                }
              />
            </div>
          )}

          {input.game === "ROULETTE" && (
            <div>
              <label className="platform-label">
                Проверяемая ставка на число
              </label>

              <input
                type="number"

                className="platform-field numeric"

                min={0}

                max={36}

                value={input.rouletteNumber}

                onChange={(event) =>
                  update(
                    "rouletteNumber",

                    Number(event.target.value),
                  )
                }
              />
            </div>
          )}

          {input.game === "PLINKO" && (
            <div className="grid grid-cols-2 gap-3">
              <select
                aria-label="Количество рядов"

                className="platform-field"

                value={input.rows}

                onChange={(event) =>
                  update(
                    "rows",

                    Number(
                      event.target.value,
                    ) as PlinkoRows,
                  )
                }
              >
                {[8, 12, 16].map((rows) => (
                  <option key={rows} value={rows}>
                    {rows} рядов
                  </option>
                ))}
              </select>

              <input
                type="number"

                aria-label="Количество шаров"

                className="platform-field numeric"

                min={1}

                max={32}

                value={input.count}

                onChange={(event) =>
                  update(
                    "count",

                    Number(event.target.value),
                  )
                }
              />
            </div>
          )}

          {input.game === "WHEEL" && (
            <select
              aria-label="Размер Wheel"

              className="platform-field"

              value={input.wheelSize}

              onChange={(event) =>
                update(
                  "wheelSize",

                  Number(
                    event.target.value,
                  ) as WheelSize,
                )
              }
            >
              <option value={24}>
                24 сектора
              </option>

              <option value={32}>
                32 сектора
              </option>
            </select>
          )}

          {(
            input.game === "WHEEL" ||
            input.game === "PLINKO"
          ) && (
            <select
              aria-label="Уровень риска"

              className="platform-field"

              value={input.risk}

              onChange={(event) =>
                update(
                  "risk",

                  event.target.value as Risk,
                )
              }
            >
              <option value="LOW">
                Низкий риск
              </option>

              <option value="MEDIUM">
                Средний риск
              </option>

              <option value="HIGH">
                Высокий риск
              </option>
            </select>
          )}

          <div>
            <label
              htmlFor="fair-expected-commitment"

              className="platform-label"
            >
              Предварительно сохранённый хэш
            </label>

            <textarea
              id="fair-expected-commitment"

              rows={3}

              className="platform-field numeric text-xs"

              placeholder="Необязательно"

              value={expectedHash}

              onChange={(event) =>
                setExpectedHash(event.target.value)
              }
            />
          </div>

          <p className="text-xs leading-5 text-white/40">
            Вычисления выполняются локально.
            Для демонстрационного расчёта выплат
            применяется ставка 10.00 DEMO.
          </p>
        </div>

        <div className="spatial-surface space-y-5 p-6">
          <div className="flex items-center gap-3">
            <Fingerprint
              size={25}

              className="text-orbit-cyan"
            />

            <h2 className="text-xl font-semibold">
              Результат вычисления
            </h2>
          </div>

          {evaluation.error && (
            <div className="rounded-2xl border border-orbit-scarlet/20 bg-orbit-scarlet/5 p-4 text-sm text-orbit-scarlet">
              {evaluation.error}
            </div>
          )}

          {!evaluation.data &&
            !evaluation.error && (
              <p className="text-sm leading-6 text-white/45">
                Введите раскрытый Server Seed или
                сгенерируйте демонстрационный пример.
              </p>
            )}

          {evaluation.data && (
            <>
              <div>
                <div className="platform-label">
                  SHA-256 Commitment
                </div>

                <code className="numeric block break-all rounded-2xl bg-black/20 p-4 text-xs leading-6 text-orbit-cyan">
                  {evaluation.data.commitment}
                </code>
              </div>

              <div>
                <div className="platform-label">
                  HMAC-SHA256 · Block 0
                </div>

                <code className="numeric block break-all rounded-2xl bg-black/20 p-4 text-xs leading-6 text-orbit-violet">
                  {evaluation.data.hmac}
                </code>
              </div>

              <div
                className="rounded-2xl border p-4 text-sm"

                style={{
                  color:
                    hashMatches === true
                      ? "#46F2AD"
                      : hashMatches === false
                        ? "#FF718D"
                        : "#FFD28A",

                  borderColor:
                    hashMatches === true
                      ? "#46F2AD30"
                      : hashMatches === false
                        ? "#FF718D30"
                        : "#FFD28A30",
                }}
              >
                {hashMatches === true
                  ? "Предварительный хэш совпадает."
                  : hashMatches === false
                    ? "Предварительный хэш не совпадает."
                    : "Результат вычислен, но предварительный хэш не указан."}
              </div>

              <div>
                <div className="platform-label">
                  Вычисленный игровой результат
                </div>

                <pre
                  data-testid="fair-calculated-result"

                  className="numeric max-h-[460px] overflow-auto rounded-2xl bg-black/25 p-4 text-xs leading-6 text-white/75"
                >
                  {JSON.stringify(
                    evaluation.data.outcome,

                    null,

                    2,
                  )}
                </pre>
              </div>
            </>
          )}

          <div className="border-t border-white/[0.07] pt-5">
            <div className="platform-label">
              Текущий хэш вашего следующего раунда
            </div>

            <code className="numeric block break-all text-xs text-white/45">
              {playerSeed?.commitment ?? "—"}
            </code>
          </div>
        </div>
      </section>

      <section className="spatial-surface space-y-4 p-6">
        <h2 className="font-semibold">
          Что именно подтверждает проверка?
        </h2>

        <p className="text-sm leading-7 text-white/55">
          Сравнение предварительно сохранённого хэша
          с раскрытым Server Seed позволяет обнаружить
          подмену сида после публикации обязательства.
          Повторное вычисление проверяет соответствие
          результата заявленному алгоритму.
        </p>

        <p className="text-sm leading-7 text-white/55">
          Процедура сама по себе не доказывает отсутствие
          предварительного отбора неопубликованных сидов.
          Для Mines из сидов воспроизводится расположение
          мин, но не последовательность решений игрока.
        </p>
      </section>
    </div>
  );
}
