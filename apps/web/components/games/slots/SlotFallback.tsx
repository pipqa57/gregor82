"use client";

import type {
  SlotMatrix,
} from "@orbit/shared";

import { SLOT_NAMES } from "./SlotPaytable";

interface SlotFallbackProps {
  matrix: SlotMatrix;
  busy: boolean;
}

export function SlotFallback({
  matrix,
  busy,
}: SlotFallbackProps) {
  return (
    <div
      className="slot-fallback"
      data-testid="slots-fallback"
    >
      <div className="slot-fallback-heading">
        <strong>NEON FORTUNE</strong>

        <span>
          Режим совместимости
        </span>
      </div>

      <div
        className={
          busy
            ? "slot-fallback-grid is-spinning"
            : "slot-fallback-grid"
        }
        aria-busy={busy}
      >
        {[0, 1, 2].map((row) =>
          matrix.map((column, reel) => (
            <div
              key={`${reel}:${row}`}
              className="slot-fallback-cell"
            >
              {busy
                ? "◆"
                : SLOT_NAMES[column[row]!]}
            </div>
          )),
        )}
      </div>

      <p>
        {busy
          ? "Вращение барабанов…"
          : "Для полной 3D-сцены необходим WebGL2."}
      </p>
    </div>
  );
}
