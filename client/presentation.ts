import type {
  Player,
  BetView
} from "@/shared/contracts";

export interface Presentation {
  bet: BetView;
  authoritative: Player;
  displayed: Player;
  startedAt: number;
}

export function beginPresentation(
  previous: Player,
  incoming: Player
): Presentation | null {
  const previousIds = new Set(
    previous.history.map(item => item.id)
  );

  const bet = incoming.history.find(
    item => !previousIds.has(item.id)
  );

  if (!bet) return null;

  if (
    bet.game !== "ROULETTE" &&
    bet.game !== "DICE" &&
    bet.game !== "MINES"
  ) {
    return null;
  }

  const displayed: Player = {
    ...incoming,

    balance: Math.max(
      0,
      incoming.balance - bet.payout
    ),

    history: incoming.history.filter(
      item => item.id !== bet.id
    )
  };

  return {
    bet,
    authoritative: incoming,
    displayed,
    startedAt: Date.now()
  };
}
