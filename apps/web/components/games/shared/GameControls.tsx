"use client";

import type { ReactNode } from "react";
import type { Risk } from "@orbit/shared";

import {
  Segmented,
  GlassPanel,
} from "@/components/ui/primitives";

export function GameControls({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <GlassPanel className="space-y-4 p-4 sm:p-5">
      {children}
    </GlassPanel>
  );
}

export function RiskControl({
  value,
  onChange,
  disabled,
}: {
  value: Risk;
  onChange: (value: Risk) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="eyebrow">Уровень риска</div>

      <Segmented<Risk>
        value={value}
        onChange={onChange}
        disabled={disabled}
        options={[
          { value: "LOW", label: "Низкий" },
          { value: "MEDIUM", label: "Средний" },
          { value: "HIGH", label: "Высокий" },
        ]}
      />
    </div>
  );
}

export function GameMetric({
  label,
  value,
  color = "#ffffff",
}: {
  label: string;
  value: ReactNode;
  color?: string;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-white/[0.07] bg-white/[0.035] px-4 py-3">
      <div className="eyebrow">{label}</div>

      <div
        className="numeric mt-1 truncate text-lg font-semibold"
        style={{ color }}
      >
        {value}
      </div>
    </div>
  );
}

export function SceneFallback({
  message,
}: {
  message: string;
}) {
  return (
    <div className="absolute inset-0 flex items-center justify-center p-8">
      <div className="glass max-w-sm p-6 text-center">
        <div className="eyebrow text-orbit-cyan">
          Режим совместимости
        </div>

        <p className="mt-3 text-sm leading-6 text-white/65">
          {message}
        </p>
      </div>
    </div>
  );
}
