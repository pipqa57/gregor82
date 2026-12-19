"use client";

import {
  BookOpen,
  FastForward,
  Play,
  Repeat2,
  Square,
} from "lucide-react";

import { motion } from "framer-motion";

import {
  MAX_STAKE,
  MIN_STAKE,
  SLOT_STAKE_STEP,
  formatCredits,
  validSlotStake,
} from "@orbit/shared";

import {
  StakeInput,
} from "@/components/ui/StakeInput";

interface SlotControlsProps {
  amount: number;
  balance: number;

  busy: boolean;
  online: boolean;

  turbo: boolean;

  autoCount: number;
  remaining: number;

  onAmount: (value: number) => void;
  onTurbo: (value: boolean) => void;

  onAutoCount: (value: number) => void;

  onAutoStart: () => void;
  onAutoStop: () => void;

  onSpin: () => void;
  onPaytable: () => void;
}

export function normalizeSlotStake(
  amount: number,
  balance: number,
): number {
  const maximum = Math.floor(
    Math.min(MAX_STAKE, balance) /
      SLOT_STAKE_STEP,
  ) * SLOT_STAKE_STEP;

  const rounded = Math.floor(
    amount / SLOT_STAKE_STEP,
  ) * SLOT_STAKE_STEP;

  if (maximum < MIN_STAKE) {
    return MIN_STAKE;
  }

  return Math.max(
    MIN_STAKE,
    Math.min(maximum, rounded),
  );
}

export function SlotControls({
  amount,
  balance,
  busy,
  online,
  turbo,
  autoCount,
  remaining,
  onAmount,
  onTurbo,
  onAutoCount,
  onAutoStart,
  onAutoStop,
  onSpin,
  onPaytable,
}: SlotControlsProps) {
  const automatic = remaining > 0;

  const valid =
    validSlotStake(amount) &&
    amount <= balance;

  const canSpin =
    online &&
    valid &&
    !busy &&
    !automatic;

  return (
    <section
      className="glass slot-controls"
      data-testid="slots-controls"
    >
      <div className="slot-controls-stake">
        <StakeInput
          value={amount}
          balance={balance}
          maximum={
            Math.floor(
              Math.min(MAX_STAKE, balance) /
                SLOT_STAKE_STEP,
            ) * SLOT_STAKE_STEP
          }
          onChange={(value) => {
            onAmount(
              normalizeSlotStake(value, balance),
            );
          }}
          disabled={busy || automatic}
          label="Общая ставка"
        />

        <div className="slot-presets">
          {[100, 500, 1000, 2500, 10000].map(
            (preset) => (
              <button
                key={preset}
                type="button"
                disabled={
                  busy ||
                  automatic ||
                  preset > balance
                }
                className={
                  amount === preset
                    ? "slot-preset is-selected"
                    : "slot-preset"
                }
                onClick={() => onAmount(preset)}
              >
                {preset / 100}
              </button>
            ),
          )}
        </div>

        <div className="slot-stake-details">
          <span>На одну линию</span>

          <strong className="numeric">
            {formatCredits(amount / 10)}
          </strong>
        </div>
      </div>

      <div className="slot-controls-actions">
        <div className="slot-mode-row">
          <button
            type="button"
            data-testid="slots-turbo"
            aria-pressed={turbo}
            disabled={busy || automatic}
            className={
              turbo
                ? "slot-mode is-turbo"
                : "slot-mode"
            }
            onClick={() => onTurbo(!turbo)}
          >
            <FastForward size={17} />

            TURBO
          </button>

          <label className="slot-auto-select">
            <Repeat2 size={17} />

            <select
              value={autoCount}
              aria-label="Количество автоматических вращений"
              disabled={busy || automatic}
              onChange={(event) => {
                onAutoCount(
                  Number(event.target.value),
                );
              }}
            >
              {[5, 10, 20, 50].map((count) => (
                <option
                  key={count}
                  value={count}
                >
                  {count} вращений
                </option>
              ))}
            </select>
          </label>
        </div>

        <motion.button
          type="button"
          data-testid="slots-spin"
          className="slot-spin-button"
          disabled={!canSpin}
          whileTap={
            canSpin ? { scale: 0.967 } : undefined
          }
          whileHover={
            canSpin ? { scale: 1.012 } : undefined
          }
          transition={{
            type: "spring",
            stiffness: 390,
            damping: 25,
          }}
          onClick={onSpin}
        >
          <span className="slot-spin-shine" />

          <Play
            size={21}
            fill="currentColor"
          />

          <span>
            {!online
              ? "НЕТ СОЕДИНЕНИЯ"
              : busy
                ? "ВРАЩЕНИЕ"
                : "SPIN"}
          </span>

          <kbd>SPACE</kbd>
        </motion.button>

        <div className="slot-bottom-actions">
          <button
            type="button"
            className="slot-secondary-action"
            data-testid="slots-paytable"
            onClick={onPaytable}
          >
            <BookOpen size={16} />

            Выплаты
          </button>

          {automatic ? (
            <button
              type="button"
              data-testid="slots-auto-stop"
              className="slot-secondary-action is-stop"
              onClick={onAutoStop}
            >
              <Square size={15} />

              Стоп · {remaining}
            </button>
          ) : (
            <button
              type="button"
              data-testid="slots-auto-start"
              className="slot-secondary-action"
              disabled={!canSpin}
              onClick={onAutoStart}
            >
              <Repeat2 size={16} />

              Auto Spin
            </button>
          )}
        </div>
      </div>

      {!valid && (
        <p
          className="slot-error"
          role="alert"
        >
          Проверьте баланс и ставку.
          Шаг ставки — 0.10 DEMO.
        </p>
      )}
    </section>
  );
}
