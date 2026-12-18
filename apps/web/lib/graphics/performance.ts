export interface GraphicsReport {
  averageFps: number;

  p95FrameMs: number;

  drawCalls: number;

  triangles: number;

  geometries: number;

  textures: number;

  sampledFrames: number;

  capturedAt: number;
}

declare global {
  interface Window {
    __ORBIT_GRAPHICS__?: GraphicsReport;
  }
}

export function publishGraphicsReport(
  report: GraphicsReport,
): void {
  if (typeof window === "undefined") {
    return;
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_QA !== "true"
  ) {
    return;
  }

  window.__ORBIT_GRAPHICS__ = report;
}
