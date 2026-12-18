"use client";

import {
  useMemo,
  useState
} from "react";

import {
  Undo2,
  Trash2,
  CopyPlus
} from "lucide-react";

import {
  RED,
  rouletteMultiplier
} from "@/shared/fair";

import {
  addChip,
  choiceKey,
  validatePositions,
  type RoulettePosition
} from "@/shared/roulette";

import {
  credits,
  MAX_BET,
  type RouletteChoice
} from "@/shared/contracts";

import { audio } from "@/client/audio";

interface Props {
  balance: number;
  disabled: boolean;

  onSpin: (
    positions: RoulettePosition[]
  ) => Promise<boolean>;
}

const chips = [
  100,
  500,
  1000,
  2500,
  10000,
  50000
];

export default function RouletteTable({
  balance,
  disabled,
  onSpin
}: Props) {
  const [chip, setChip] = useState(1000);

  const [positions, setPositions] = useState<
    RoulettePosition[]
  >([]);

  const [undo, setUndo] = useState<
    RoulettePosition[][]
  >([]);

  const [hover, setHover] = useState<
    RouletteChoice | null
  >(null);

  const [error, setError] = useState("");

  const total = useMemo(
    () => positions.reduce(
      (sum, item) => sum + item.amount,
      0
    ),
    [positions]
  );

  function commit(next: RoulettePosition[]) {
    if (disabled) return;

    if (next.length) {
      validatePositions(next);
    }

    const cost = next.reduce(
      (sum, item) => sum + item.amount,
      0
    );

    if (cost > balance) {
      throw new Error("Недостаточно демо-кредитов");
    }

    setUndo(history => [
      ...history.slice(-99),
      positions
    ]);

    setPositions(next);
    setError("");

    audio.click();
  }

  function place(choice: RouletteChoice) {
    try {
      commit(
        addChip(positions, choice, chip)
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось добавить фишку"
      );
    }
  }

  function remove(choice: RouletteChoice) {
    const key = choiceKey(choice);

    commit(
      positions.filter(
        item => choiceKey(item.choice) !== key
      )
    );
  }

  function zone(
    label: string,
    choice: RouletteChoice,
    color = ""
  ) {
    const key = choiceKey(choice);

    const value = positions.find(
      item => choiceKey(item.choice) === key
    )?.amount;

    const covered =
      choice.kind === "straight" &&
      hover &&
      rouletteMultiplier(
        hover,
        choice.value!
      ) > 0;

    return (
      <button
        key={key}
        data-testid={`zone-${key}`}
        disabled={disabled}
        className={[
          "zone",
          "multi-zone",
          color,
          covered ? "covered" : "",
          value ? "occupied" : ""
        ].join(" ")}

        onMouseEnter={() => setHover(choice)}
        onMouseLeave={() => setHover(null)}

        onClick={() => place(choice)}

        onContextMenu={event => {
          event.preventDefault();

          if (!disabled) {
            remove(choice);
          }
        }}
      >
        {label}

        {value && (
          <span className="placed-chip">
            {value / 100}
          </span>
        )}
      </button>
    );
  }

  function number(value: number) {
    return zone(
      String(value),
      { kind: "straight", value },
      value === 0
        ? "green"
        : RED.has(value)
          ? "red"
          : "black"
    );
  }

  return (
    <section className="roulette-table">
      <div className="roulette-scroll">
        <div className="roulette-body">
          <div className="zero">
            {number(0)}
          </div>

          <div className="roulette-numbers">
            {[3, 2, 1].map(offset => (
              <div className="roulette-row" key={offset}>
                {Array.from(
                  { length: 12 },
                  (_, i) => number(i * 3 + offset)
                )}

                {zone("2:1", {
                  kind: "column",
                  value: offset
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="zones">
          {[1, 2, 3].map(value =>
            zone(
              `${(value - 1) * 12 + 1}–${value * 12}`,
              { kind: "dozen", value }
            )
          )}
        </div>

        <div className="zones">
          {zone("ЧЁТ", { kind: "even" })}

          {zone(
            "КРАСНОЕ",
            { kind: "red" },
            "red"
          )}

          {zone(
            "ЧЁРНОЕ",
            { kind: "black" },
            "black"
          )}

          {zone("НЕЧЁТ", { kind: "odd" })}
        </div>
      </div>

      <div className="chips">
        {chips.map(value => (
          <button
            key={value}
            disabled={disabled}
            data-testid={`chip-${value}`}

            className={
              value === chip
                ? "chip selected-chip"
                : "chip"
            }

            onClick={() => {
              setChip(value);
              audio.click();
            }}
          >
            {value / 100}
          </button>
        ))}
      </div>

      <div className="roulette-tools">
        <button
          className="secondary row"
          disabled={!undo.length || disabled}
          onClick={() => {
            setPositions(undo[undo.length - 1] ?? []);
            setUndo(undo.slice(0, -1));
            setError("");
          }}
        >
          <Undo2 size={16} />
          Отменить
        </button>

        <button
          className="secondary row"
          disabled={!positions.length || disabled}
          onClick={() => commit([])}
        >
          <Trash2 size={16} />
          Очистить
        </button>

        <button
          className="secondary row"
          disabled={
            disabled ||
            !positions.length ||
            total * 2 > Math.min(balance, MAX_BET)
          }
          onClick={() => {
            commit(
              positions.map(item => ({
                ...item,
                amount: item.amount * 2
              }))
            );
          }}
        >
          <CopyPlus size={16} />
          Удвоить
        </button>
      </div>

      <div className="row between">
        <span>
          Позиций: {positions.length}
        </span>

        <strong data-testid="roulette-total">
          {credits(total)} DEMO
        </strong>
      </div>

      {error && <p className="danger">{error}</p>}

      <button
        data-testid="roulette-spin"
        className="primary large"
        disabled={
          disabled ||
          !positions.length ||
          total > balance
        }
        onClick={() => void onSpin(positions)}
      >
        {disabled
          ? "Вращение..."
          : `Вращать · ${credits(total)}`}
      </button>
    </section>
  );
}
