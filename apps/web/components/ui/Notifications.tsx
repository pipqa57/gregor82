"use client";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import {
  CheckCircle2,
  AlertCircle,
  Info,
  X,
} from "lucide-react";

import { useOrbit } from "@/stores/orbit";

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const colors = {
  success: "#46F2AD",
  error: "#FF526D",
  info: "#55E8FF",
};

export function Notifications() {
  const notifications = useOrbit(
    (state) => state.notifications,
  );

  const dismiss = useOrbit(
    (state) => state.dismissNotification,
  );

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className={
        "pointer-events-none fixed bottom-5 " +
        "right-5 z-[100] flex w-[min(360px,calc(100vw-40px))] " +
        "flex-col gap-3"
      }
    >
      <AnimatePresence initial={false}>
        {notifications.map((notification) => {
          const Icon =
            icons[notification.kind];

          return (
            <motion.div
              key={notification.id}
              layout
              initial={{
                opacity: 0,
                x: 30,
                scale: 0.96,
              }}
              animate={{
                opacity: 1,
                x: 0,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                x: 30,
                scale: 0.96,
              }}
              transition={{
                type: "spring",
                stiffness: 330,
                damping: 28,
              }}
              className={
                "glass-raised pointer-events-auto " +
                "flex items-start gap-3 p-4"
              }
            >
              <Icon
                size={19}
                className="mt-0.5 shrink-0"
                style={{
                  color:
                    colors[notification.kind],
                }}
              />

              <p
                className={
                  "min-w-0 flex-1 break-words " +
                  "text-sm leading-5 text-white/80"
                }
              >
                {notification.message}
              </p>

              <button
                type="button"
                aria-label="Закрыть уведомление"
                onClick={() => {
                  dismiss(notification.id);
                }}
                className="text-white/35 hover:text-white"
              >
                <X size={16} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
