"use client";

import {
  useEffect,
  useRef,

  type ReactNode,
} from "react";

import { X } from "lucide-react";

interface PlatformModalProps {
  open: boolean;

  title: string;

  onClose: () => void;

  children: ReactNode;
}

export function PlatformModal({
  open,
  title,
  onClose,
  children,
}: PlatformModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;

    if (!element) return;

    if (open && !element.open) {
      element.showModal();
    }

    if (!open && element.open) {
      element.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();

        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="
        m-auto
        max-h-[88dvh]
        w-[min(540px,94vw)]
        overflow-y-auto
        rounded-[26px]
        border
        border-white/10
        bg-[#0c101b]
        p-0
        text-white
        shadow-2xl
        backdrop:bg-black/65
        backdrop:backdrop-blur-md
      "
    >
      <div className="space-y-5 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight">
            {title}
          </h2>

          <button
            type="button"
            aria-label="Закрыть"
            onClick={onClose}
            className="platform-icon"
          >
            <X size={19} />
          </button>
        </div>

        {children}
      </div>
    </dialog>
  );
}
