"use client";

import {
  Component,
  type ReactNode,
} from "react";

import {
  MonitorOff,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/primitives";

interface Props {
  children: ReactNode;

  fallback?: ReactNode;
}

interface State {
  failed: boolean;
  revision: number;
}

export class GraphicsBoundary extends Component<
  Props,
  State
> {
  public state: State = {
    failed: false,
    revision: 0,
  };

  static getDerivedStateFromError(): Partial<State> {
    return {
      failed: true,
    };
  }

  public render() {
    if (this.state.failed) {
      return (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 p-6 text-center">
          <MonitorOff
            size={36}
            className="text-white/35"
          />

          <h3 className="text-lg font-medium">
            3D-рендеринг недоступен
          </h3>

          <p className="max-w-md text-sm leading-6 text-white/45">
            Проверьте аппаратное ускорение браузера.
            Состояние раунда продолжает обновляться
            через сервер.
          </p>

          {this.props.fallback}

          <Button
            onClick={() => {
              this.setState((state) => ({
                failed: false,
                revision: state.revision + 1,
              }));
            }}
          >
            <RefreshCw size={16} />

            Повторить
          </Button>
        </div>
      );
    }

    return (
      <div
        key={this.state.revision}
        className="absolute inset-0"
      >
        {this.props.children}
      </div>
    );
  }
}
