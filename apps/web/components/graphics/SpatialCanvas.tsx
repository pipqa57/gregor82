"use client";

import {
  Suspense,
  useEffect,
  useState,
  type ReactNode,
  type MutableRefObject,
} from "react";

import {
  Canvas,
  useThree,
} from "@react-three/fiber";

import {
  PerformanceMonitor,
} from "@react-three/drei";

import {
  ACESFilmicToneMapping,
  SRGBColorSpace,
} from "three";

import { GraphicsBoundary } from "./GraphicsBoundary";

import { SpatialEffects } from "./SpatialEffects";

import {
  usePreferences,
} from "@/stores/preferences";

interface Props {
  children: ReactNode;

  camera?: {
    position: [number, number, number];
    fov: number;
  };

  impact?: MutableRefObject<number>;

  fallback?: ReactNode;
}

function ContextMonitor({
  onLoss,
}: {
  onLoss: () => void;
}) {
  const gl = useThree(
    (state) => state.gl,
  );

  useEffect(() => {
    const canvas = gl.domElement;

    const lost = (event: Event) => {
      event.preventDefault();

      onLoss();
    };

    canvas.addEventListener(
      "webglcontextlost",
      lost,
    );

    return () => {
      canvas.removeEventListener(
        "webglcontextlost",
        lost,
      );
    };
  }, [gl, onLoss]);

  return null;
}

function CanvasContent({
  children,
  impact,
}: Pick<Props, "children" | "impact">) {
  const reduced = usePreferences(
    (state) => state.reducedEffects,
  );

  const setDpr = useThree(
    (state) => state.setDpr,
  );

  return (
    <>
      <PerformanceMonitor
        bounds={() => [42, 57]}
        onDecline={() => {
          setDpr(1);
        }}
        onIncline={() => {
          setDpr(
            reduced
              ? 1
              : Math.min(
                  window.devicePixelRatio,
                  1.65,
                ),
          );
        }}
        onFallback={() => {
          setDpr(1);
        }}
      />

      <Suspense fallback={null}>
        {children}

        <SpatialEffects impact={impact} />
      </Suspense>
    </>
  );
}

export function SpatialCanvas({
  children,

  camera = {
    position: [0, 3, 10],
    fov: 45,
  },

  impact,
  fallback,
}: Props) {
  const [supported, setSupported] =
    useState<boolean | null>(null);

  const [lost, setLost] = useState(false);

  const reduced = usePreferences(
    (state) => state.reducedEffects,
  );

  useEffect(() => {
    const canvas =
      document.createElement("canvas");

    const context = canvas.getContext(
      "webgl2",
    );

    setSupported(Boolean(context));

    context
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext();
  }, []);

  if (supported === null) {
    return (
      <div className="absolute inset-0 grid place-items-center text-sm text-white/30">
        Инициализация графики…
      </div>
    );
  }

  if (!supported || lost) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-5 text-center">
        <p className="text-sm text-white/45">
          {lost
            ? "Графический контекст потерян"
            : "WebGL 2 недоступен"}
        </p>

        {fallback}

        {lost && (
          <button
            type="button"
            className="control px-4"
            onClick={() => setLost(false)}
          >
            Восстановить графику
          </button>
        )}
      </div>
    );
  }

  return (
    <GraphicsBoundary fallback={fallback}>
      <Canvas
        dpr={reduced ? 1 : [1, 1.65]}
        camera={{
          ...camera,
          near: 0.05,
          far: 1800,
        }}
        gl={{
          antialias: true,

          alpha: true,

          powerPreference: "high-performance",

          preserveDrawingBuffer: false,

          stencil: false,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping =
            ACESFilmicToneMapping;

          gl.toneMappingExposure = 1.08;

          gl.outputColorSpace =
            SRGBColorSpace;
        }}
      >
        <ContextMonitor
          onLoss={() => setLost(true)}
        />

        <CanvasContent impact={impact}>
          {children}
        </CanvasContent>
      </Canvas>
    </GraphicsBoundary>
  );
}
