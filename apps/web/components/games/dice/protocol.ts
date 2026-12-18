export function validDiceSimulation(
  simulation: DicePhysicsSuccess,
): boolean {
  if (
    !Number.isInteger(simulation.frameCount) ||
    simulation.frameCount < 2 ||
    simulation.frameCount >
      DICE_PHYSICS.maximumSeconds *
        DICE_PHYSICS.sampleRate +
        1
  ) {
    return false;
  }

  if (
    simulation.frames.length !==
    simulation.frameCount * DICE_PHYSICS.stride
  ) {
    return false;
  }

  if (
    simulation.impacts.length % 2 !== 0 ||
    simulation.sampleRate <= 0 ||
    !Number.isFinite(simulation.duration) ||
    simulation.duration <= 0
  ) {
    return false;
  }

  for (const value of simulation.frames) {
    if (!Number.isFinite(value)) return false;
  }

  for (const value of simulation.impacts) {
    if (!Number.isFinite(value)) return false;
  }

  for (const quaternion of simulation.markings) {
    const length = Math.hypot(...quaternion);

    if (
      !Number.isFinite(length) ||
      Math.abs(length - 1) > 0.002
    ) {
      return false;
    }
  }

  return true;
}
