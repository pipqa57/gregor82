"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import {
  Activity,
  Bot,
  SendHorizontal,
  X,
} from "lucide-react";

import {
  formatCredits,
  formatMultiplier,
} from "@orbit/shared";

import { GAME_META } from "@/lib/games";

import { sendChat } from "@/lib/network/realtime";

import { useOrbit } from "@/stores/orbit";

import {
  Button,
  Segmented,
} from "@/components/ui/primitives";

function LiveBets() {
  const feed = useOrbit(
    (state) => state.feed,
  );

  const userId = useOrbit(
    (state) => state.player?.id,
  );

  const [winsOnly, setWinsOnly] =
    useState(false);

  const visible = winsOnly
    ? feed.filter(
        (bet) =>
          bet.payout > bet.stake,
      )
    : feed;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between py-4">
        <span className="eyebrow">
          Live bets
        </span>

        <label className="flex items-center gap-2 text-xs text-white/50">
          <input
            type="checkbox"
            className="accent-orbit-emerald"
            checked={winsOnly}
            onChange={(event) => {
              setWinsOnly(
                event.target.checked,
              );
            }}
          />

          Только прибыль
        </label>
      </div>

      <div
        className={
          "min-h-0 flex-1 space-y-2 " +
          "overflow-y-auto pr-1"
        }
      >
        <AnimatePresence initial={false}>
          {visible.map((bet) => {
            const game =
              GAME_META[bet.game];

            const Icon = game.icon;

            const mine =
              bet.userId === userId;

            const win =
              bet.payout > bet.stake;

            return (
              <motion.div
                key={bet.id}
                initial={{
                  opacity: 0,
                  y: -10,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                exit={{
                  opacity: 0,
                }}
                transition={{
                  duration: 0.24,
                }}
                className={[
                  "rounded-2xl border p-3",

                  mine
                    ? "border-orbit-cyan/15 bg-orbit-cyan/[0.045]"
                    : "border-white/[0.04] bg-white/[0.02]",
                ].join(" ")}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={
                      "grid h-8 w-8 shrink-0 " +
                      "place-items-center rounded-xl"
                    }
                    style={{
                      color: game.color,

                      backgroundColor:
                        `${game.color}10`,
                    }}
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.65}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-medium">
                        {mine
                          ? "Вы"
                          : bet.name}
                      </span>

                      {bet.isBot && (
                        <span
                          title="Демонстрационный бот"
                          className={
                            "flex items-center gap-1 " +
                            "text-[9px] text-white/35"
                          }
                        >
                          <Bot size={11} />
                          BOT
                        </span>
                      )}
                    </div>

                    <span className="text-[10px] text-white/35">
                      {game.title}
                    </span>
                  </div>

                  <span
                    className={[
                      "numeric text-xs",

                      win
                        ? "text-orbit-emerald"
                        : "text-white/45",
                    ].join(" ")}
                  >
                    {formatMultiplier(
                      bet.multiplier,
                    )}
                  </span>
                </div>

                <div className="mt-3 flex justify-between gap-2 text-[11px]">
                  <span className="numeric text-white/40">
                    {formatCredits(bet.stake)}
                  </span>

                  <span className="text-white/20">
                    →
                  </span>

                  <span
                    className={[
                      "numeric",

                      win
                        ? "text-orbit-emerald"
                        : "text-white/55",
                    ].join(" ")}
                  >
                    {formatCredits(
                      bet.payout,
                    )}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {visible.length === 0 && (
          <p className="py-8 text-center text-xs text-white/30">
            Новые ставки появятся здесь
          </p>
        )}
      </div>
    </div>
  );
}

function Chat() {
  const chat = useOrbit(
    (state) => state.chat,
  );

  const userId = useOrbit(
    (state) => state.player?.id,
  );

  const online = useOrbit(
    (state) =>
      state.connection === "ONLINE",
  );

  const list = useRef<HTMLDivElement>(null);

  const stickToBottom = useRef(true);

  const [text, setText] = useState("");

  const [sending, setSending] =
    useState(false);

  useEffect(() => {
    const node = list.current;

    if (!node || !stickToBottom.current) {
      return;
    }

    node.scrollTop = node.scrollHeight;
  }, [chat]);

  async function submit() {
    const message = text.trim();

    if (
      sending ||
      !online ||
      message.length === 0
    ) {
      return;
    }

    setSending(true);

    try {
      await sendChat(message);

      setText("");

      stickToBottom.current = true;
    } catch (error) {
      useOrbit.getState().notify(
        error instanceof Error
          ? error.message
          : "Не удалось отправить сообщение",

        "error",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 pt-4">
      <div
        ref={list}
        onScroll={(event) => {
          const node =
            event.currentTarget;

          stickToBottom.current =
            node.scrollHeight -
            node.scrollTop -
            node.clientHeight <
            70;
        }}
        className={
          "min-h-0 flex-1 space-y-4 " +
          "overflow-y-auto pr-1"
        }
      >
        {chat.map((message) => {
          const mine =
            message.userId === userId;

          return (
            <div
              key={message.id}
              className="space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <span
                  className={[
                    "truncate text-xs font-semibold",

                    mine
                      ? "text-orbit-cyan"
                      : "text-white/70",
                  ].join(" ")}
                >
                  {mine
                    ? "Вы"
                    : message.name}
                </span>

                {message.isBot && (
                  <span className="text-[9px] text-white/35">
                    BOT
                  </span>
                )}

                <span className="numeric ml-auto text-[10px] text-white/25">
                  {new Date(
                    message.time,
                  ).toLocaleTimeString(
                    "ru-RU",

                    {
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  )}
                </span>
              </div>

              <p
                className={
                  "break-words text-sm leading-5 " +
                  "text-white/60 [overflow-wrap:anywhere]"
                }
              >
                {message.text}
              </p>
            </div>
          );
        })}

        {chat.length === 0 && (
          <p className="text-center text-xs text-white/30">
            Чат пока пуст
          </p>
        )}
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();

          void submit();
        }}
      >
        <input
          className="field !min-h-11 min-w-0 text-sm"
          value={text}
          maxLength={200}
          placeholder="Сообщение…"
          aria-label="Сообщение в чат"
          disabled={!online}
          onChange={(event) => {
            setText(
              event.target.value,
            );
          }}
        />

        <Button
          type="submit"
          aria-label="Отправить сообщение"
          variant="primary"
          disabled={
            sending ||
            !online ||
            !text.trim()
          }
          className="!min-h-11 !px-3"
        >
          <SendHorizontal size={17} />
        </Button>
      </form>
    </div>
  );
}

export function LivePanel() {
  const open = useOrbit(
    (state) => state.liveOpen,
  );

  const tab = useOrbit(
    (state) => state.liveTab,
  );

  const setTab = useOrbit(
    (state) => state.setLiveTab,
  );

  const setOpen = useOrbit(
    (state) => state.setLiveOpen,
  );

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            aria-label="Закрыть боковую панель"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className={
              "fixed inset-0 z-30 bg-black/65 " +
              "backdrop-blur-sm xl:hidden"
            }
          />

          <motion.aside
            initial={{
              opacity: 0,
              x: 24,
            }}
            animate={{
              opacity: 1,
              x: 0,
            }}
            exit={{
              opacity: 0,
              x: 24,
            }}
            transition={{
              type: "spring",
              stiffness: 290,
              damping: 30,
            }}
            className={
              "glass fixed bottom-3 right-3 top-3 " +
              "z-40 flex w-[min(340px,calc(100vw-24px))] " +
              "flex-col p-4 " +
              "xl:sticky xl:bottom-auto xl:right-auto xl:top-5 " +
              "xl:z-20 xl:h-[calc(100dvh-130px)] " +
              "xl:min-h-[500px] xl:w-[310px] xl:self-start"
            }
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity
                  size={17}
                  className="text-orbit-cyan"
                />

                <span className="text-sm font-medium">
                  Прямой эфир
                </span>
              </div>

              <Button
                aria-label="Свернуть панель"
                variant="ghost"
                className="!p-1.5"
                onClick={() => {
                  setOpen(false);
                }}
              >
                <X size={17} />
              </Button>
            </div>

            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                {
                  value: "bets",
                  label: "Ставки",
                },

                {
                  value: "chat",
                  label: "Чат",
                },
              ]}
            />

            {tab === "bets"
              ? <LiveBets />
              : <Chat />}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
