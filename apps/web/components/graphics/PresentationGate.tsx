"use client";

import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";

import { serverClock } from "@/lib/network/clock";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import {
  acknowledgeVisualGate,
  registerVisualGate,
  releaseVisualGate,
} from "@/lib/presentation/visualGate";

interface PresentationGateProps {
  job: PresentationJob;
  ready?: boolean;
}

export function PresentationGate({
  job,
  ready = true,
}: PresentationGateProps) {
  const acknowledged = useRef(false);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    acknowledged.current = false;

    registerVisualGate(job);

    return () => {
      if (raf.current !== null) {
        cancelAnimationFrame(raf.current);
      }

      releaseVisualGate(job.id);
    };
  }, [job.id, job.endsAt]);

  useFrame(() => {
    if (!ready || acknowledged.current) return;

    if (serverClock.now() < job.endsAt) return;

    acknowledged.current = true;

    raf.current = requestAnimationFrame(() => {
      acknowledgeVisualGate(job.id);
    });
  });

  return null;
}
