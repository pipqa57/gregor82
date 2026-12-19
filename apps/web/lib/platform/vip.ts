export const VIP_LEVELS = [
  {
    level: 1,
    name: "Orbit",
    threshold: 0,
    color: "#92A3BE",
  },

  {
    level: 2,
    name: "Nova",
    threshold: 1000_00,
    color: "#55E8FF",
  },

  {
    level: 3,
    name: "Prism",
    threshold: 5000_00,
    color: "#818CF8",
  },

  {
    level: 4,
    name: "Plasma",
    threshold: 25000_00,
    color: "#B181FF",
  },

  {
    level: 5,
    name: "Aurora",
    threshold: 100000_00,
    color: "#46F2AD",
  },

  {
    level: 6,
    name: "Zenith",
    threshold: 500000_00,
    color: "#FFD28A",
  },
] as const;

export function getVipProgress(totalWagered: number) {
  let index = 0;

  for (let i = 0; i < VIP_LEVELS.length; i++) {
    if (totalWagered >= VIP_LEVELS[i].threshold) {
      index = i;
    }
  }

  const current = VIP_LEVELS[index];

  const next = VIP_LEVELS[index + 1] ?? null;

  const progress = next
    ? Math.max(
        0,
        Math.min(
          1,
          (totalWagered - current.threshold) /
            (next.threshold - current.threshold),
        ),
      )
    : 1;

  return {
    current,

    next,

    progress,

    remaining: next
      ? Math.max(
          0,
          next.threshold - totalWagered,
        )
      : 0,
  };
}
