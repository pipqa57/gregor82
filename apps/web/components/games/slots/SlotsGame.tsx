"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import {
  SLOT_RTP,
  formatCredits,
  formatMultiplier,
  slotMatrix,
  validSlotStake,
  type SlotsResult,
} from "@orbit/shared";

import {
  useOrbit,
  spendableBalance,
  hasActivePresentation,
} from "@/stores/orbit";

import {
  usePreferences,
} from "@/stores/preferences";

import {
  sendPersonal,
  unresolvedCommands,
} from "@/lib/network/realtime";

import {
  serverClock,
} from "@/lib/network/clock";

import {
  SpatialCanvas,
} from "@/components/graphics/SpatialCanvas";

import {
  createSlotMotionPlan,
  INITIAL_SLOT_STOPS,
} from "./slotMotion";

import {
  getSlotTurbo,
  setSlotTurbo,
  slotPlaybackTurbo,
} from "./slotPresentation";

import { SlotsScene } from "./SlotsScene";
import { SlotControls } from "./SlotControls";
import { SlotPaytable } from "./SlotPaytable";
import { SlotFallback } from "./SlotFallback";

import { useSlotSound } from "./useSlotSound";

import "./slots.css";

function winTitle(multiplier: number): string {
  if (multiplier >= 1_000_000) {
    return "SUPER WIN";
  }

  if (multiplier >= 500_000) {
    return "MEGA WIN";
  }

  if (multiplier >= 100_000) {
    return "BIG WIN";
  }

  if (multiplier > 10_000) {
    return "ВЫИГРЫШ";
  }

  if (multiplier === 10_000) {
    return "ВОЗВРАТ СТАВКИ";
  }

  return "ВЫПЛАТА";
}

export function SlotsGame() {
  const connection = useOrbit(
    (state) => state.connection,
  );

  const displayedBalance = useOrbit(
    (state) => state.displayedBalance,
  );

  const playerBalance = useOrbit(
    (state) => state.player?.balance ?? 0,
  );

  const job = useOrbit(
    (state) => state.jobs.find(
      (item) => item.game === "SLOTS",
    ) ?? null,
  );

  // Только опубликованная история.
  const lastBet = useOrbit(
    (state) => state.history.find(
      (bet) => bet.game === "SLOTS",
    ) ?? null,
  );

  const reducedEffects = usePreferences(
    (state) => state.reducedEffects,
  );

  const [amount, setAmount] = useState(1000);

  const [pending, setPending] = useState(false);

  const [turbo, setTurbo] = useState(false);

  const [paytable, setPaytable] = useState(false);

  const [autoCount, setAutoCount] = useState(10);

  const [remaining, setRemaining] = useState(0);

  const [celebration, setCelebration] = useState<{
    betId: string;
    startsAt: number;
  } | null>(null);

  const mounted = useRef(false);

  const requestLock = useRef(false);

  const previousJobId = useRef<string | null>(null);

  const autoGeneration = useRef(0);

  const impact = useRef(0);

  const balance = Math.min(
    displayedBalance,
    playerBalance,
  );

  const busy = pending || job !== null;

  const online = connection === "ONLINE";

  const publishedResult =
    lastBet?.result?.game === "SLOTS"
      ? lastBet.result
      : null;

  const idleStops =
    publishedResult?.stops ??
    INITIAL_SLOT_STOPS;

  const plan = useMemo(() => {
    if (!job || job.bet.result?.game !== "SLOTS") {
      return null;
    }

    return createSlotMotionPlan(
      job.bet.result,
      idleStops,
      slotPlaybackTurbo(job.id),
    );
  }, [job, idleStops]);

  const visibleMatrix = useMemo(
    () => slotMatrix(idleStops),
    [idleStops],
  );

  useSlotSound(job, plan);

  useEffect(() => {
    mounted.current = true;

    setTurbo(getSlotTurbo());

    return () => {
      mounted.current = false;
      autoGeneration.current++;
    };
  }, []);

  const stopAuto = useCallback(() => {
    autoGeneration.current++;

    if (mounted.current) {
      setRemaining(0);
    }
  }, []);

  useEffect(() => {
    if (!online) {
      stopAuto();
    }
  }, [online, stopAuto]);

  useEffect(() => {
    function visibility(): void {
      if (document.hidden) {
        stopAuto();
      }
    }

    document.addEventListener(
      "visibilitychange",
      visibility,
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        visibility,
      );
    };
  }, [stopAuto]);

  useEffect(() => {
    if (job) {
      previousJobId.current = job.id;

      setCelebration(null);

      return;
    }

    const completedId = previousJobId.current;

    if (!completedId) {
      return;
    }

    if (lastBet?.id !== completedId) {
      return;
    }

    previousJobId.current = null;

    if (
      lastBet.payout > 0 &&
      lastBet.result?.game === "SLOTS"
    ) {
      setCelebration({
        betId: completedId,
        startsAt: serverClock.now(),
      });

      if (lastBet.multiplier >= 100_000) {
        impact.current = 0.58;
      }
    }
  }, [job, lastBet]);

  const published = useMemo(() => {
    if (
      !celebration ||
      !lastBet ||
      !publishedResult ||
      lastBet.id !== celebration.betId
    ) {
      return null;
    }

    return {
      ...celebration,
      result: publishedResult,
    };
  }, [celebration, lastBet, publishedResult]);

  const performSpin = useCallback(async (): Promise<boolean> => {
    if (requestLock.current) {
      return false;
    }

    const state = useOrbit.getState();

    if (
      state.connection !== "ONLINE" ||
      hasActivePresentation("SLOTS") ||
      document.hidden
    ) {
      return false;
    }

    if (!validSlotStake(amount)) {
      state.notify(
        "Ставка должна быть кратна 0.10 DEMO",
        "error",
      );

      return false;
    }

    if (spendableBalance() < amount) {
      state.notify(
        "Недостаточно DEMO-кредитов",
        "error",
      );

      return false;
    }

    requestLock.current = true;
    setPending(true);

    try {
      await sendPersonal({
        type: "SLOTS_SPIN",
        amount,
      });

      return true;
    } catch (error) {
      state.notify(
        error instanceof Error
          ? error.message
          : "Не удалось выполнить вращение",
        "error",
      );

      return false;
    } finally {
      requestLock.current = false;

      if (mounted.current) {
        setPending(false);
      }
    }
  }, [amount]);

  const spin = useCallback(() => {
    if (
      remaining > 0 ||
      paytable ||
      busy
    ) {
      return;
    }

    void performSpin();
  }, [remaining, paytable, busy, performSpin]);

  const startAuto = useCallback(() => {
    if (
      busy ||
      !online ||
      remaining > 0 ||
      !validSlotStake(amount) ||
      amount > spendableBalance()
    ) {
      return;
    }

    autoGeneration.current++;

    setRemaining(autoCount);
  }, [
    busy,
    online,
    remaining,
    amount,
    autoCount,
  ]);

  useEffect(() => {
    if (
      remaining <= 0 ||
      busy ||
      !online ||
      paytable
    ) {
      return;
    }

    const generation = autoGeneration.current;

    const timer = setTimeout(async () => {
      if (
        !mounted.current ||
        generation !== autoGeneration.current ||
        document.hidden
      ) {
        return;
      }

      const currentBalance = spendableBalance();

      if (currentBalance < amount) {
        stopAuto();

        useOrbit.getState().notify(
          "Auto Spin остановлен: недостаточно средств",
          "info",
        );

        return;
      }

      const accepted = await performSpin();

      if (
        !mounted.current ||
        generation !== autoGeneration.current
      ) {
        return;
      }

      if (!accepted) {
        stopAuto();

        return;
      }

      setRemaining((value) => Math.max(0, value - 1));
    }, turbo ? 230 : 680);

    return () => clearTimeout(timer);
  }, [
    remaining,
    busy,
    online,
    amount,
    turbo,
    paytable,
    performSpin,
    stopAuto,
  ]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent): void {
      if (
        event.code !== "Space" ||
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (
          target.isContentEditable ||
          target.closest(
            "input, textarea, select, button, a, " +
            "[contenteditable], [role=dialog], dialog",
          )
        )
      ) {
        return;
      }

      if (
        paytable ||
        document.querySelector("dialog[open]")
      ) {
        return;
      }

      event.preventDefault();

      spin();
    }

    window.addEventListener(
      "keydown",
      handleKey,
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKey,
      );
    };
  }, [spin, paytable]);

  const canSpin =
    online &&
    !busy &&
    remaining === 0 &&
    validSlotStake(amount) &&
    amount <= balance;

  return (
    <div
      className="slot-game"
      data-testid="slots-game"
    >
      <div
        className="glass orbit-stage slot-stage"
        data-testid="slots-stage"
      >
        <SpatialCanvas
          camera={{
            position: [0.27, 0.22, 15],
            fov: 28,
          }}
          impact={impact}
          fallback={
            <SlotFallback
              matrix={visibleMatrix}
              busy={busy}
            />
          }
        >
          <SlotsScene
            job={job}
            plan={plan}
            idleStops={idleStops}
            published={published}
            enabled={canSpin}
            reducedEffects={reducedEffects}
            onSpin={spin}
          />
        </SpatialCanvas>

        <div className="slot-stage-badges">
          <span>5 × 3</span>

          <span>10 LINES</span>

          <span>
            RTP {(SLOT_RTP * 100).toFixed(1)}%
          </span>
        </div>

        <AnimatePresence>
          {!busy &&
            published &&
            lastBet &&
            published.result.payout > 0 && (
              <motion.div
                key={published.betId}
                className={
                  published.result.multiplier >= 100_000
                    ? "slot-win-banner is-big"
                    : "slot-win-banner"
                }
                data-testid="slots-result"
                initial={{
                  opacity: 0,
                  y: 18,
                  scale: 0.94,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                }}
                exit={{
                  opacity: 0,
                  y: 8,
                  scale: 0.97,
                }}
                transition={{
                  type: "spring",
                  stiffness: 280,
                  damping: 23,
                }}
              >
                <span>
                  {winTitle(published.result.multiplier)}
                </span>

                <strong className="numeric">
                  {formatCredits(published.result.payout)}
                  {" DEMO"}
                </strong>

                <span className="numeric">
                  {formatMultiplier(
                    published.result.multiplier,
                  )}
                </span>
              </motion.div>
            )}
        </AnimatePresence>
      </div>

      <SlotControls
        amount={amount}
        balance={balance}
        busy={busy}
        online={online}
        turbo={turbo}
        autoCount={autoCount}
        remaining={remaining}
        onAmount={setAmount}
        onTurbo={(value) => {
          setTurbo(value);
          setSlotTurbo(value);
        }}
        onAutoCount={setAutoCount}
        onAutoStart={startAuto}
        onAutoStop={stopAuto}
        onSpin={spin}
        onPaytable={() => {
          stopAuto();
          setPaytable(true);
        }}
      />

      <SlotPaytable
        open={paytable}
        onClose={() => setPaytable(false)}
      />
    </div>
  );
}
