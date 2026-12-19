"use client";

import {
  SLOT_PAYLINES,
  SLOT_PAYTABLE,
  SLOT_PAY_SYMBOLS,
  SLOT_RTP,
  type SlotPayline,
  type SlotSymbol,
} from "@orbit/shared";

import {
  PlatformModal,
} from "@/components/platform/PlatformModal";

export const SLOT_NAMES: Record<SlotSymbol, string> = {
  CHERRY: "Neon Cherry",
  LEMON: "Plasma Lemon",
  PLUM: "Cyber Plum",
  BELL: "Volt Bell",
  BAR: "Holo Bar",
  DIAMOND: "Diamond",
  SEVEN: "Cyber 777",
  WILD: "WILD",
  SCATTER: "SCATTER",
};

function LineDiagram({
  line,
  index,
}: {
  line: SlotPayline;
  index: number;
}) {
  const points = line
    .map((row, reel) => (
      `${15 + reel * 27},${13 + row * 20}`
    ))
    .join(" ");

  return (
    <div className="slot-line-diagram">
      <span className="numeric">
        {String(index + 1).padStart(2, "0")}
      </span>

      <svg
        viewBox="0 0 138 66"
        role="img"
        aria-label={`Линия ${index + 1}`}
      >
        {Array.from({ length: 15 }, (_, cell) => {
          const reel = cell % 5;
          const row = Math.floor(cell / 5);

          const active = line[reel] === row;

          return (
            <rect
              key={cell}
              x={4 + reel * 27}
              y={5 + row * 20}
              width={22}
              height={16}
              rx={4}
              fill={
                active
                  ? "rgba(85,232,255,.2)"
                  : "rgba(255,255,255,.045)"
              }
              stroke={
                active
                  ? "rgba(85,232,255,.65)"
                  : "rgba(255,255,255,.07)"
              }
            />
          );
        })}

        <polyline
          points={points}
          fill="none"
          stroke="#55E8FF"
          strokeWidth={2.3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {line.map((row, reel) => (
          <circle
            key={reel}
            cx={15 + reel * 27}
            cy={13 + row * 20}
            r={2.7}
            fill="#D5FBFF"
          />
        ))}
      </svg>
    </div>
  );
}

interface SlotPaytableProps {
  open: boolean;
  onClose: () => void;
}

export function SlotPaytable({
  open,
  onClose,
}: SlotPaytableProps) {
  return (
    <PlatformModal
      open={open}
      title="Neon Fortune — выплаты"
      onClose={onClose}
    >
      <div className="slot-paytable">
        <div className="slot-paytable-intro">
          <strong>5 × 3</strong>
          <strong>10 линий</strong>

          <strong className="text-orbit-emerald">
            RTP {(SLOT_RTP * 100).toFixed(1)}%
          </strong>
        </div>

        <p>
          Общая ставка делится поровну между десятью
          фиксированными линиями. Выигрыш рассчитывается
          слева направо.
        </p>

        <table>
          <thead>
            <tr>
              <th>Символ</th>
              <th>3</th>
              <th>4</th>
              <th>5</th>
            </tr>
          </thead>

          <tbody>
            {SLOT_PAY_SYMBOLS.map((symbol) => (
              <tr key={symbol}>
                <td>{SLOT_NAMES[symbol]}</td>

                {SLOT_PAYTABLE[symbol].map(
                  (factor, index) => (
                    <td
                      key={index}
                      className="numeric"
                    >
                      {factor}×
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>

        <p className="slot-paytable-note">
          Множители таблицы применяются к ставке
          на одну линию.
        </p>

        <section>
          <h3>WILD</h3>

          <p>
            Заменяет любой обычный символ, кроме
            SCATTER. На каждой линии выбирается самая
            длинная подходящая комбинация. При одинаковой
            длине используется более высокая выплата.
          </p>
        </section>

        <section>
          <h3>SCATTER — мгновенный бонус</h3>

          <p>
            Учитывается в любой видимой позиции,
            независимо от линий.
          </p>

          <div className="slot-scatter-table">
            <div>
              <span>3 SCATTER</span>
              <strong>3×</strong>
            </div>

            <div>
              <span>4 SCATTER</span>
              <strong>10×</strong>
            </div>

            <div>
              <span>5 SCATTER</span>
              <strong>50×</strong>
            </div>
          </div>

          <p>
            Бонус рассчитывается от общей ставки
            и прибавляется к выигрышам линий.
          </p>
        </section>

        <section>
          <h3>Все выигрышные линии</h3>

          <div className="slot-lines-grid">
            {SLOT_PAYLINES.map((line, index) => (
              <LineDiagram
                key={index}
                line={line}
                index={index}
              />
            ))}
          </div>
        </section>

        <section>
          <h3>Честность игры</h3>

          <p>
            Результат каждого вращения определяется
            HMAC-SHA256 на основе Server Seed, Client Seed
            и nonce. Скорость анимации и режим TURBO
            не меняют вероятность выигрыша.
          </p>
        </section>

        <p className="slot-paytable-note">
          Теоретический RTP не гарантирует возврат
          конкретной ставки. Используются только
          виртуальные DEMO-кредиты.
        </p>
      </div>
    </PlatformModal>
  );
}
