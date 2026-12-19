import type { Metadata } from "next";

import { notFound } from "next/navigation";

import {
  PLATFORM_GAMES,
  findGame,
} from "@/lib/platform/catalog";

import { GamePage } from "@/components/platform/GamePage";

interface GameRouteProps {
  params: Promise<{
    name: string;
  }>;
}

export function generateStaticParams() {
  return PLATFORM_GAMES.map((game) => ({
    name: game.slug,
  }));
}

export async function generateMetadata({
  params,
}: GameRouteProps): Promise<Metadata> {
  const { name } = await params;

  const game = findGame(name);

  if (!game) {
    return {
      title: "Игра не найдена",
    };
  }

  return {
    title: game.name,

    description:
      `${game.subtitle} — NEON ORBIT DEMO`,
  };
}

export default async function GameRoute({
  params,
}: GameRouteProps) {
  const { name } = await params;

  const game = findGame(name);

  if (!game) {
    notFound();
  }

  return <GamePage game={game.id} />;
}
