"use client";

import {
  motion,
  type HTMLMotionProps,
} from "framer-motion";

import type { ReactNode } from "react";

import { sound } from "@/lib/audio/SoundEngine";

const variants = {
  default:
    "control text-white/85",

  primary:
    "bg-[#55E8FF] text-[#031419] " +
    "shadow-[0_0_30px_rgba(85,232,255,0.16)] " +
    "hover:bg-[#82EFFF]",

  success:
    "bg-[#46F2AD] text-[#042117] " +
    "shadow-[0_0_32px_rgba(70,242,173,0.16)] " +
    "hover:bg-[#76F7C3]",

  danger:
    "bg-[#FF526D]/15 text-[#FF8196] " +
    "border border-[#FF526D]/20",

  ghost:
    "text-white/60 hover:text-white " +
    "hover:bg-white/[0.05]",
} as const;

interface ButtonProps
  extends HTMLMotionProps<"button"> {
  variant?: keyof typeof variants;

  silent?: boolean;
}

export function Button({
  variant = "default",
  className = "",
  disabled,
  silent = false,
  children,
  onClick,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      whileTap={
        disabled
          ? undefined
          : { scale: 0.965 }
      }
      whileHover={
        disabled
          ? undefined
          : { y: -1 }
      }
      transition={{
        type: "spring",
        stiffness: 480,
        damping: 29,
      }}
      onClick={(event) => {
        if (!silent) {
          sound.click();
        }

        onClick?.(event);
      }}
      className={[
        "inline-flex items-center justify-center",
        "gap-2 rounded-[14px] px-4 py-3",
        "text-sm font-semibold",
        "transition-colors",
        "disabled:pointer-events-none",
        "disabled:opacity-40",
        variants[variant],
        className,
      ].join(" ")}
      {...props}
    >
      {children}
    </motion.button>
  );
}

interface PanelProps {
  children: ReactNode;

  className?: string;
}

export function GlassPanel({
  children,
  className = "",
}: PanelProps) {
  return (
    <section
      className={`glass ${className}`}
    >
      {children}
    </section>
  );
}

interface BadgeProps {
  children: ReactNode;

  color?: string;
}

export function Badge({
  children,
  color = "#55E8FF",
}: BadgeProps) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 " +
        "rounded-full border px-2.5 py-1 " +
        "text-[10px] font-semibold tracking-wide"
      }
      style={{
        color,

        backgroundColor: `${color}0D`,
        borderColor: `${color}26`,
      }}
    >
      {children}
    </span>
  );
}

interface SegmentedProps<T extends string> {
  value: T;

  options: readonly {
    value: T;
    label: string;
  }[];

  onChange: (value: T) => void;

  disabled?: boolean;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: SegmentedProps<T>) {
  return (
    <div
      className={
        "flex rounded-2xl border border-white/[0.07] " +
        "bg-black/20 p-1"
      }
    >
      {options.map((option) => {
        const active =
          value === option.value;

        return (
          <motion.button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              sound.click();

              onChange(option.value);
            }}
            className={[
              "min-h-10 flex-1 rounded-xl px-2",
              "text-xs font-medium",
              "transition-colors",
              "disabled:opacity-40",

              active
                ? "bg-white/[0.1] text-white shadow-lg"
                : "text-white/40 hover:text-white/80",
            ].join(" ")}
          >
            {option.label}
          </motion.button>
        );
      })}
    </div>
  );
}
