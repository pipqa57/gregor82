"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowUpRight,
  Rocket,
  Repeat2,
} from "lucide-react";

import {
  formatCredits,
  crashPayout,
} from "@orbit/shared";

import {
  useOrbit,
  spendableBalance,
} from "@/stores/orbit";

import {
  sendCrash,
} from "@/lib/network/realtime";

import {
  serverClock,
  visualCrashX100,
} from "@/lib/network/clock";

import {
  validStake,
} from "@/lib/money";

import {
  Button,
  GlassPanel,
} from "@/components/ui/primitives";

import {
  StakeInput,
} from "@/components/ui/StakeInput";

function parseAutoCashout(
  value: string,
): number | null {
  const normalized =
    value.replace(",", ".");

  if (
    !/^\d{1,3}(?:\.\d{0,2})?$/.test(
      normalized,
    )
  ) {
    return null;
  }

  const [whole, decimals = ""] =
    normalized.split(".");

  const result =
    Number(whole) * 100 +
    Number(
      decimals.padEnd(2, "0"),
    );

  if (result < 101 || result > 99999) {
    return null;
  }

  return result;
}

function CrashBetPanel({
  slot,
}: {
  slot: 0 | 1;
}) {
  const phase = useOrbit(
    (state) => state.crash?.phase,
  );

  const roundId = useOrbit(
    (state) => state.crash?.roundId,
  );

  const balance = useOrbit(
    (state) => state.displayedBalance,
  );

  const online = useOrbit(
    (state) =>
      state.connection === "ONLINE",
  );

  const activeBet = useOrbit(
    (state) =>
      state.player?.crashBets.find(
        (bet) =>
          bet.slot === slot &&
          bet.roundId === state.crash?.roundId,
      ),
  );

  const settledBet = useOrbit(
    (state) =>
      state.history.find(
        (bet) =>
          bet.game === "CRASH" &&
          bet.slot === slot &&
          bet.roundId === state.crash?.roundId,
      ),
  );

  const [amount, setAmount] =
    useState(slot === 0 ? 1000 : 500);

  const [autoCashout, setAutoCashout] =
    useState(slot === 0);

  const [cashoutValue, setCashoutValue] =
    useState(slot === 0 ? "2.00" : "3.00");

  const [remainingBets, setRemainingBets] =
    useState(0);

  const [roundCount, setRoundCount] =
    useState(5);

  const [busy, setBusy] =
    useState(false);

  const lock = useRef(false);

  const lastAutoRound =
    useRef<string | null>(null);

  const livePayout =
    useRef<HTMLSpanElement>(null);

  const target = autoCashout
    ? parseAutoCashout(cashoutValue)
    : 0;

  const valid =
    validStake(amount, balance) &&
    target !== null;

  const canCashout =
    Boolean(activeBet) &&
    phase === "FLYING";

  const canBet =
    online &&
    !busy &&
    !activeBet &&
    !settledBet &&
    phase === "WAITING" &&
    valid;

  useEffect(() => {
    if (!activeBet || phase !== "FLYING") {
      return;
    }

    let frame = 0;

    function update() {
      const crash =
        useOrbit.getState().crash;

      if (
        crash &&
        activeBet &&
        livePayout.current
      ) {
        const x = visualCrashX100(
          crash,
          serverClock.now(),
        );

        livePayout.current.textContent =
          formatCredits(
            crashPayout(
              activeBet.stake,
              x,
            ),
          );
      }

      frame =
        requestAnimationFrame(update);
    }

    update();

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [activeBet, phase]);

  async function placeBet(
    automatic = false,
  ) {
    const state = useOrbit.getState();

    const crash = state.crash;

    if (
      lock.current ||
      !crash ||
      crash.phase !== "WAITING" ||
      state.connection !== "ONLINE" ||
      target === null ||
      !validStake(
        amount,
        spendableBalance(),
      )
    ) {
      if (automatic) {
        setRemainingBets(0);
      }

      return;
    }

    lock.current = true;

    setBusy(true);

    try {
      await sendCrash({
        type: "CRASH_BET",

        roundId: crash.roundId,

        slot,

        amount,

        autoCashoutX100: target,
      });

      if (automatic) {
        setRemainingBets(
          (current) =>
            Math.max(0, current - 1),
        );
      }
    } catch (error) {
      setRemainingBets(0);

      useOrbit.getState().notify(
        error instanceof Error
          ? error.message
          : "Ставка отклонена",

        "error",
      );
    } finally {
      lock.current = false;

      setBusy(false);
    }
  }

  async function cashout() {
    if (
      lock.current ||
      !roundId ||
      !activeBet
    ) {
      return;
    }

    lock.current = true;

    setBusy(true);

    try {
      await sendCrash({
        type: "CRASH_CASHOUT",

        roundId,

        slot,
      });
    } catch (error) {
      useOrbit.getState().notify(
        error instanceof Error
          ? error.message
          : "Cashout не подтверждён",

        "error",
      );
    } finally {
      lock.current = false;

      setBusy(false);
    }
  }

  useEffect(() => {
    if (!online) {
      setRemainingBets(0);

      return;
    }

    if (
      remainingBets <= 0 ||
      phase !== "WAITING" ||
      !roundId ||
      activeBet ||
      settledBet ||
      lastAutoRound.current === roundId
    ) {
      return;
    }

    lastAutoRound.current =
      roundId;

    if (!valid) {
      setRemainingBets(0);

      return;
    }

    void placeBet(true);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    remainingBets,
    online,
    phase,
    roundId,
    activeBet,
    settledBet,
    valid,
  ]);

  const configurationLocked =
    Boolean(activeBet) ||
    busy ||
    remainingBets > 0;

  return (
    <GlassPanel className="space-y-4 p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={
              "numeric grid h-6 w-6 place-items-center " +
              "rounded-lg bg-white/[0.06] text-xs"
            }
          >
            {slot + 1}
          </span>

          <span className="text-sm font-medium">
            Полёт {slot === 0 ? "A" : "B"}
          </span>
        </div>

        {activeBet && (
          <span className="text-xs text-orbit-cyan">
            Ставка принята
          </span>
        )}

        {settledBet && (
          <span
            className={
              settledBet.payout > 0
                ? "numeric text-xs text-orbit-emerald"
                : "numeric text-xs text-orbit-scarlet"
            }
          >
            {formatCredits(
              settledBet.payout,
            )}
          </span>
        )}
      </div>

      <StakeInput
        value={amount}
        balance={balance}
        onChange={setAmount}
        disabled={configurationLocked}
      />

      <div className="grid grid-cols-2 items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-white/60">
          <input
            type="checkbox"
            disabled={configurationLocked}
            checked={autoCashout}
            onChange={(event) => {
              setAutoCashout(
                event.target.checked,
              );
            }}
            className="accent-orbit-cyan"
          />

          Автовывод
        </label>

        <div className="relative">
          <input
            className="field numeric !min-h-10 pr-8 text-sm"
            aria-label={`Автовывод панели ${slot + 1}`}
            inputMode="decimal"
            disabled={
              !autoCashout ||
              configurationLocked
            }
            value={cashoutValue}
            onChange={(event) => {
              const next =
                event.target.value;

              if (
                /^\d{0,3}(?:[.,]\d{0,2})?$/.test(
                  next,
                )
              ) {
                setCashoutValue(next);
              }
            }}
          />

          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/35">
            ×
          </span>
        </div>
      </div>

      {autoCashout && target === null && (
        <p className="text-xs text-orbit-scarlet">
          Множитель от 1.01× до 999.99×
        </p>
      )}

      {canCashout ? (
        <Button
          variant="success"
          className="min-h-16 w-full"
          disabled={!online || busy}
          onClick={() => void cashout()}
        >
          <ArrowUpRight size={20} />

          <span>Забрать</span>

          <span
            ref={livePayout}
            className="numeric"
          >
            {formatCredits(
              activeBet?.stake ?? 0,
            )}
          </span>
        </Button>
      ) : (
        <Button
          variant="primary"
          className="min-h-16 w-full"
          disabled={!canBet}
          onClick={() => {
            void placeBet();
          }}
        >
          <Rocket size={19} />

          {busy
            ? "Подтверждение…"
            : activeBet
              ? "Ожидание старта"
              : settledBet
                ? "Раунд сыгран"
                : phase === "WAITING"
                  ? `Ставка ${formatCredits(amount)}`
                  : "Следующий раунд"}
        </Button>
      )}

      <div className="flex items-center gap-2 border-t border-white/[0.06] pt-4">
        <input
          type="number"
          aria-label="Количество автоматических раундов"
          min={1}
          max={50}
          value={roundCount}
          disabled={
            remainingBets > 0 ||
            busy
          }
          className="field numeric !min-h-10 !w-20 text-sm"
          onChange={(event) => {
            setRoundCount(
              Math.max(
                1,
                Math.min(
                  50,
                  Math.floor(
                    Number(event.target.value),
                  ) || 1,
                ),
              ),
            );
          }}
        />

        <Button
          variant={
            remainingBets > 0
              ? "danger"
              : "default"
          }
          className="flex-1 !py-2"
          disabled={
            remainingBets === 0 &&
            (
              !online ||
              !valid ||
              busy
            )
          }
          onClick={() => {
            if (remainingBets > 0) {
              setRemainingBets(0);

              return;
            }

            setRemainingBets(roundCount);
          }}
        >
          <Repeat2 size={15} />

          {remainingBets > 0
            ? `Стоп · ${remainingBets}`
            : "Автоставка"}
        </Button>
      </div>
    </GlassPanel>
  );
}

export function CrashControls() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <CrashBetPanel slot={0} />

      <CrashBetPanel slot={1} />
    </div>
  );
}
