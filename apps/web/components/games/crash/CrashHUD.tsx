"use client";

import {
  useEffect,
  useRef,
} from "react";

import {
  crashPayout,

  formatCredits,
} from "@orbit/shared";

import {
  serverClock,

  visualCrashX100,
} from "@/lib/network/clock";

import { useOrbit } from "@/stores/orbit";

import "./crash-hud.css";

export function CrashHUD() {
  const root = useRef<HTMLDivElement>(null);

  const value = useRef<HTMLDivElement>(null);

  const payout = useRef<HTMLSpanElement>(null);

  const payoutBlock = useRef<HTMLDivElement>(null);

  const status = useRef<HTMLSpanElement>(null);

  const crashPhase = useOrbit(
    (state) => state.crash?.phase,
  );

  useEffect(() => {
    let animation = 0;

    let previousValue = "";

    let previousPayout = "";

    let previousStatus = "";

    function render() {
      const state = useOrbit.getState();

      const crash = state.crash;

      if (
        !crash ||
        !root.current ||
        !value.current ||
        !status.current ||
        !payout.current ||
        !payoutBlock.current
      ) {
        animation = requestAnimationFrame(render);

        return;
      }

      const now = serverClock.now();

      let label: string;

      let number: string;

      let multiplier = 100;

      if (crash.phase === "WAITING") {
        const remaining = Math.max(
          0,

          (crash.startsAt - now) / 1000,
        );

        label = "До старта";

        number = `${remaining.toFixed(1)} с`;
      } else if (crash.phase === "FLYING") {
        multiplier = visualCrashX100(
          crash,

          now,
        );

        label = "В полёте";

        number =
          `${(multiplier / 100).toFixed(2)}×`;
      } else {
        multiplier = crash.multiplierX100;

        label = "Падение";

        number =
          `${(multiplier / 100).toFixed(2)}×`;
      }

      if (number !== previousValue) {
        value.current.textContent = number;

        previousValue = number;
      }

      if (label !== previousStatus) {
        status.current.textContent = label;

        previousStatus = label;
      }

      const high =
        crash.phase === "FLYING" &&
        multiplier >= 500;

      const compact =
        number.length >= 7;

      const highValue = String(high);

      const compactValue = String(compact);

      if (root.current.dataset.high !== highValue) {
        root.current.dataset.high = highValue;
      }

      if (
        root.current.dataset.compact !==
        compactValue
      ) {
        root.current.dataset.compact =
          compactValue;
      }

      let total = 0;

      let activePositions = 0;

      if (
        state.player &&
        crash.phase === "FLYING"
      ) {
        for (const bet of state.player.crashBets) {
          if (bet.roundId !== crash.roundId) {
            continue;
          }

          activePositions++;

          total += crashPayout(
            bet.stake,

            multiplier,
          );
        }
      }

      const showPayout =
        activePositions > 0 &&
        crash.phase === "FLYING";

      if (
        payoutBlock.current.hidden === showPayout
      ) {
        payoutBlock.current.hidden = !showPayout;
      }

      if (showPayout) {
        const text =
          `${formatCredits(total)} DEMO`;

        if (text !== previousPayout) {
          payout.current.textContent = text;

          previousPayout = text;
        }
      }

      animation = requestAnimationFrame(render);
    }

    animation = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animation);
    };
  }, []);

  return (
    <div
      ref={root}

      data-testid="crash-hud"

      data-phase={crashPhase ?? "WAITING"}

      data-high="false"

      data-compact="false"

      className="crash-spatial-hud"
    >
      <div className="crash-hud-status">
        <span className="crash-hud-indicator" />

        <span ref={status}>
          Подключение
        </span>
      </div>

      <div
        ref={value}

        className="crash-hud-multiplier numeric"

        data-testid="crash-multiplier"
      >
        1.00×
      </div>

      <div
        ref={payoutBlock}

        className="crash-hud-payout"

        hidden
      >
        <div className="crash-hud-payout-label">
          Потенциальная выплата
        </div>

        <span
          ref={payout}

          data-testid="crash-potential-payout"

          className="numeric"
        />
      </div>
    </div>
  );
}
