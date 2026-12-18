"use client";

import {
  useEffect,
  useRef,
} from "react";

import {
  animate,
  useReducedMotion,
} from "framer-motion";

import {
  formatCredits,
} from "@orbit/shared";

interface RollingNumberProps {
  value: number;

  className?: string;

  format?: (value: number) => string;
}

export function RollingNumber({
  value,
  className = "",
  format = formatCredits,
}: RollingNumberProps) {
  const element = useRef<HTMLSpanElement>(null);

  const current = useRef(value);

  const initial = useRef(
    format(value),
  );

  const reducedMotion =
    useReducedMotion();

  useEffect(() => {
    const node = element.current;

    if (!node) {
      return;
    }

    if (
      reducedMotion ||
      current.current === value
    ) {
      current.current = value;

      node.textContent = format(value);

      return;
    }

    const controls = animate(
      current.current,
      value,

      {
        duration: 0.52,

        ease: [0.2, 0.8, 0.2, 1],

        onUpdate: (next) => {
          current.current = next;

          node.textContent = format(
            Math.round(next),
          );
        },

        onComplete: () => {
          current.current = value;

          node.textContent = format(value);
        },
      },
    );

    return () => {
      controls.stop();
    };
  }, [
    value,
    format,
    reducedMotion,
  ]);

  return (
    <span
      ref={element}
      className={`numeric ${className}`}
      aria-label={format(value)}
    >
      {initial.current}
    </span>
  );
}
