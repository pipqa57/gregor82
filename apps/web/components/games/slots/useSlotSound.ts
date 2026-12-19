"use client";

import { useEffect } from "react";

import { sound } from "@/lib/audio/SoundEngine";

import { serverClock } from "@/lib/network/clock";

import type {
  PresentationJob,
} from "@/lib/presentation/timeline";

import type {
  SlotMotionPlan,
} from "./slotMotion";

export function useSlotSound(
  job: PresentationJob | null,
  plan: SlotMotionPlan | null,
): void {
  useEffect(() => {
    if (!job || !plan) {
      sound.stopSlots();

      return;
    }

    const elapsed = Math.max(
      0,
      serverClock.now() - job.startsAt,
    );

    const timers: ReturnType<typeof setTimeout>[] = [];

    function schedule(
      time: number,
      callback: () => void,
    ): void {
      const delay = time - elapsed;

      if (delay < -60) {
        return;
      }

      timers.push(
        setTimeout(() => {
          if (document.hidden) {
            return;
          }

          callback();
        }, Math.max(0, delay)),
      );
    }

    if (elapsed < 100) {
      schedule(0, () => sound.slotLever());
    }

    if (elapsed < plan.stopTimes[4]!) {
      schedule(
        Math.max(elapsed, plan.timings.windup),
        () => sound.slotMotor(),
      );
    }

    plan.stopTimes.forEach((stop, reel) => {
      schedule(stop, () => {
        sound.slotReelStop(reel);
      });
    });

    if (plan.suspenseAt !== null) {
      schedule(plan.suspenseAt, () => {
        sound.slotSuspense();
      });
    }

    schedule(
      plan.stopTimes[4]! + plan.timings.rebound,
      () => sound.stopSlots(),
    );

    function visibilityChange(): void {
      if (document.hidden) {
        sound.stopSlots();
      }
    }

    document.addEventListener(
      "visibilitychange",
      visibilityChange,
    );

    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }

      document.removeEventListener(
        "visibilitychange",
        visibilityChange,
      );

      sound.stopSlots();
    };
  }, [job, plan]);
}
