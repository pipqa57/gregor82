"use client";

import {
  Orbit,
  Sparkles,
  Gem,
  Eclipse,
  Activity,
  Crown,
} from "lucide-react";

import type { AvatarId } from "@orbit/shared";

const AVATAR_STYLE = {
  ORBIT: {
    icon: Orbit,
    color: "#55E8FF",
  },

  NOVA: {
    icon: Sparkles,
    color: "#A28AFF",
  },

  PRISM: {
    icon: Gem,
    color: "#46F2AD",
  },

  ECLIPSE: {
    icon: Eclipse,
    color: "#818CF8",
  },

  PULSE: {
    icon: Activity,
    color: "#FF718D",
  },

  ZENITH: {
    icon: Crown,
    color: "#FFD28A",
  },
} as const;

export function PlayerAvatar({
  avatar = "ORBIT",

  size = 38,
}: {
  avatar?: AvatarId;

  size?: number;
}) {
  const style = AVATAR_STYLE[avatar];

  const Icon = style.icon;

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,

        height: size,

        color: style.color,

        background: `
          radial-gradient(
            circle at 30% 20%,
            ${style.color}35,
            ${style.color}08 65%
          )
        `,

        border: `1px solid ${style.color}42`,

        boxShadow: `
          inset 0 1px 0 #ffffff25,
          0 0 22px ${style.color}12
        `,
      }}
    >
      <Icon
        size={Math.round(size * 0.54)}
        strokeWidth={1.65}
      />
    </span>
  );
}
