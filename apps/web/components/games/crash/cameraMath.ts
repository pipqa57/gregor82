import * as THREE from "three";

import {
  FLIGHT_CONFIG,
} from "./flightMath";

export interface CameraComposition {
  distance: number;

  offsetX: number;

  offsetY: number;

  screenX: number;

  screenY: number;

  visibleWidth: number;

  visibleHeight: number;
}

export function createCameraComposition():
  CameraComposition {
  return {
    distance: 0,

    offsetX: 0,

    offsetY: 0,

    screenX: 0.68,

    screenY: 0.62,

    visibleWidth: 0,

    visibleHeight: 0,
  };
}

export function calculateCameraComposition(
  aspect: number,

  fov: number,

  desiredDistance: number,

  progress: number,

  out: CameraComposition,
): void {
  const safeAspect = Math.max(
    0.25,

    aspect,
  );

  const verticalHalfAngle =
    THREE.MathUtils.degToRad(fov * 0.5);

  const tangent =
    Math.tan(verticalHalfAngle);

  const mobile = safeAspect < 1.05;

  const startX = mobile ? 0.66 : 0.61;

  const finalX = mobile ? 0.68 : 0.69;

  const startY = mobile ? 0.64 : 0.61;

  const finalY = mobile ? 0.65 : 0.61;

  const screenX = THREE.MathUtils.lerp(
    startX,

    finalX,

    progress,
  );

  const screenY = THREE.MathUtils.lerp(
    startY,

    finalY,

    progress,
  );

  const border = mobile ? 0.055 : 0.07;

  const horizontalRoom =
    Math.max(
      0.05,

      Math.min(
        screenX - border,

        1 - screenX - border,
      ),
    );

  const verticalRoom =
    Math.max(
      0.05,

      Math.min(
        screenY - border,

        1 - screenY - border,
      ),
    );

  const radius =
    FLIGHT_CONFIG.rocketBoundingRadius;

  const minimumDistanceX =
    radius /
    (2 * tangent * safeAspect * horizontalRoom);

  const minimumDistanceY =
    radius /
    (2 * tangent * verticalRoom);

  const distance = Math.max(
    desiredDistance,

    minimumDistanceX + radius,

    minimumDistanceY + radius,
  );

  const visibleHeight =
    2 * distance * tangent;

  const visibleWidth =
    visibleHeight * safeAspect;

  out.distance = distance;

  out.visibleWidth = visibleWidth;

  out.visibleHeight = visibleHeight;

  out.screenX = screenX;

  out.screenY = screenY;

  out.offsetX =
    (screenX - 0.5) * visibleWidth;

  out.offsetY =
    (screenY - 0.5) * visibleHeight;
}
