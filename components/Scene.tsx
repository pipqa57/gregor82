"use client";

import {
  Component,
  useEffect,
  useState,
  Suspense,
  type ReactNode
} from "react";

import { Canvas } from "@react-three/fiber";
import { Stars } from "@react-three/drei";

import {
  EffectComposer,
  Bloom
} from "@react-three/postprocessing";

import type {
  Game,
  CrashState,
  BetView,
  MineView
} from "@/shared/contracts";

import Rocket from "@/scenes/Rocket";
import Roulette from "@/scenes/Roulette";
import Mines from "@/scenes/Mines";
import Dice from "@/scenes/Dice";

import StudioLighting from "./StudioLighting";

export interface SceneProps {
  game: Game;
  crash: CrashState | null;
  latest?: BetView;
  mine: MineView | null;
  onCell: (cell: number) => void;
  onComplete?: () => void;
}

function Fallback(props: SceneProps) {
  const {
    mine,
    onCell,
    game,
    latest,
    onComplete
  } = props;

  useEffect(() => {
    if (!latest || !onComplete) return;

    const timeout = window.setTimeout(
      onComplete,
      900
    );

    return () => clearTimeout(timeout);
  }, [latest?.id, onComplete]);

  return (
    <div className="fallback">
      <p>Режим без WebGL</p>

      {game === "MINES" ? (
        <div className="fallback-grid">
          {Array.from({ length: 25 }, (_, index) => (
            <button
              key={index}
              disabled={
                !mine ||
                mine.opened.includes(index)
              }
              onClick={() => onCell(index)}
            >
              {mine?.opened.includes(index)
                ? "◆"
                : index + 1}
            </button>
          ))}
        </div>
      ) : (
        <strong>
          {onComplete
            ? "Расчёт результата..."
            : latest?.outcome ?? "Ожидание"}
        </strong>
      )}
    </div>
  );
}

class Boundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed
      ? this.props.fallback
      : this.props.children;
  }
}

export default function Scene(props: SceneProps) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(
      "(max-width: 768px)"
    );

    const update = () => setMobile(media.matches);

    update();

    media.addEventListener("change", update);

    return () => {
      media.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2");

      setSupported(Boolean(gl));

      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      setSupported(false);
    }
  }, []);

  if (supported === null) {
    return <div className="fallback">Инициализация 3D...</div>;
  }

  if (!supported) return <Fallback {...props} />;

  return (
    <Boundary fallback={<Fallback {...props} />}>
      <Canvas
        shadows
        camera={{
          position: [0, 0, 9],
          fov: 40,
          near: 0.1,
          far: 160
        }}
        dpr={mobile ? [1, 1.25] : [1, 1.65]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance"
        }}
      >
        <color attach="background" args={["#070b17"]} />

        <Suspense fallback={null}>
          <StudioLighting mobile={mobile} />

          <Stars
            radius={55}
            depth={28}
            count={1800}
            factor={3}
            fade
            speed={0.3}
          />

          {props.game === "CRASH" && (
            <Rocket crash={props.crash} />
          )}

          {props.game === "ROULETTE" && (
            <Roulette
              bet={props.latest}
              onComplete={props.onComplete}
            />
          )}

          {props.game === "MINES" && (
            <Mines
              mine={props.mine}
              result={props.latest}
              onCell={props.onCell}
              onComplete={props.onComplete}
            />
          )}

          {props.game === "DICE" && (
            <Dice
              bet={props.latest}
              onComplete={props.onComplete}
            />
          )}

          <EffectComposer multisampling={0}>
            <Bloom
              intensity={0.85}
              luminanceThreshold={1.05}
              luminanceSmoothing={0.25}
              mipmapBlur
            />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </Boundary>
  );
}
