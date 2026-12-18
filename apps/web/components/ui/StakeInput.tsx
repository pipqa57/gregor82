"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  MAX_STAKE,
  MIN_STAKE,
  formatCredits,
} from "@orbit/shared";

import {
  constrainStake,
  inputCredits,
  parseCredits,
} from "@/lib/money";

import { Button } from "./primitives";

interface StakeInputProps {
  value: number;

  balance: number;

  onChange: (value: number) => void;

  maximum?: number;

  disabled?: boolean;

  label?: string;
}

export function StakeInput({
  value,
  balance,
  onChange,
  maximum = MAX_STAKE,
  disabled = false,
  label = "Сумма ставки",
}: StakeInputProps) {
  const [draft, setDraft] = useState(
    inputCredits(value),
  );

  const [editing, setEditing] =
    useState(false);

  const limit = Math.min(
    maximum,
    balance,
    MAX_STAKE,
  );

  useEffect(() => {
    if (!editing) {
      setDraft(
        inputCredits(value),
      );
    }
  }, [value, editing]);

  function update(amount: number) {
    const next = constrainStake(
      amount,
      balance,
      maximum,
    );

    setDraft(
      inputCredits(next),
    );

    onChange(next);
  }

  const parsed = parseCredits(draft);

  const invalid =
    parsed === null ||
    parsed < MIN_STAKE ||
    parsed > limit;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-white/50">
          {label}
        </span>

        <span className="numeric text-xs text-white/40">
          Доступно {formatCredits(balance)}
        </span>
      </div>

      <div className="relative">
        <input
          aria-label={label}
          aria-invalid={invalid}
          disabled={disabled}
          inputMode="decimal"
          autoComplete="off"
          value={draft}
          className={[
            "field numeric pr-20 text-lg",

            invalid
              ? "border-orbit-scarlet/50"
              : "",
          ].join(" ")}
          onFocus={() => {
            setEditing(true);
          }}
          onChange={(event) => {
            const next =
              event.target.value;

            if (
              !/^\d{0,12}(?:[.,]\d{0,2})?$/.test(
                next,
              )
            ) {
              return;
            }

            setDraft(next);

            const amount =
              parseCredits(next);

            onChange(
              amount ?? 0,
            );
          }}
          onBlur={() => {
            setEditing(false);

            const amount =
              parseCredits(draft);

            update(amount ?? MIN_STAKE);
          }}
        />

        <span
          className={
            "pointer-events-none absolute right-4 " +
            "top-1/2 -translate-y-1/2 " +
            "text-[10px] font-semibold tracking-wider " +
            "text-orbit-cyan"
          }
        >
          DEMO
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button
          disabled={disabled || limit < MIN_STAKE}
          className="!min-h-9 !py-2"
          onClick={() => {
            update(
              Math.floor(value / 2),
            );
          }}
        >
          ½
        </Button>

        <Button
          disabled={disabled || limit < MIN_STAKE}
          className="!min-h-9 !py-2"
          onClick={() => {
            update(value * 2);
          }}
        >
          2×
        </Button>

        <Button
          disabled={disabled || limit < MIN_STAKE}
          className="!min-h-9 !py-2"
          onClick={() => {
            update(limit);
          }}
        >
          MAX
        </Button>
      </div>

      {invalid && (
        <p className="text-xs text-orbit-scarlet">
          {limit < MIN_STAKE
            ? "Недостаточно DEMO-кредитов"
            : `Допустимо: ${formatCredits(
                MIN_STAKE,
              )} — ${formatCredits(limit)}`}
        </p>
      )}
    </div>
  );
}
