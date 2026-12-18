"use client";

import { useMemo } from "react";

import {
  plinkoTable,
  type PlinkoRows,
  type Risk,
} from "@orbit/shared";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import {
  FitCamera,
  GameStudio,
} from "@/components/graphics/GameStudio";

import {
  PresentationGate,
} from "@/components/graphics/PresentationGate";

import { PlinkoBoard } from "./PlinkoBoard";
import { PlinkoBalls } from "./PlinkoBalls";
import { PlinkoBuckets } from "./PlinkoBuckets";

import { createBallTrack } from "./trajectory";

interface PlinkoSceneProps {
  rows: PlinkoRows;
  risk: Risk;
  jobs: PresentationJob[];
}

export function PlinkoScene({
  rows,
  risk,
  jobs,
}: PlinkoSceneProps) {
  const impacts = useMemo(
    () => new Float64Array(rows * (rows + 1) / 2),
    [rows, risk],
  );

  const landings = useMemo(
    () => new Float64Array(rows + 1),
    [rows, risk],
  );

  const table = useMemo(
    () => plinkoTable(rows, risk),
    [rows, risk],
  );

  const tracks = useMemo(() => {
    return jobs.flatMap((job) => {
      const result = job.bet.result;

      if (
        result?.game !== "PLINKO" ||
        result.rows !== rows ||
        result.risk !== risk
      ) {
        return [];
      }

      return result.balls.map((ball) =>
        createBallTrack(
          job.id,
          job.startsAt,
          result.rows,
          ball,
        ),
      );
    });
  }, [jobs, rows, risk]);

  return (
    <>
      <FitCamera
        width={10.45}
        height={9.6}
        padding={1.04}
      />

      <GameStudio accent="#55e8ff" />

      <PlinkoBoard
        rows={rows}
        impacts={impacts}
      />

      <PlinkoBalls
        tracks={tracks}
        impacts={impacts}
        landings={landings}
      />

      <PlinkoBuckets
        table={table}
        landings={landings}
      />

      {jobs.map((job) => (
        <PresentationGate key={job.id} job={job} />
      ))}
    </>
  );
}
