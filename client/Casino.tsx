"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import dynamic from "next/dynamic";

import {
  Rocket,
  CircleDot,
  Gem,
  Dices,
  Orbit,
  Volume2,
  VolumeX,
  ShieldCheck,
  MessageCircle,
  Wallet,
  Send,
  X,
  Radio,
  Plus
} from "lucide-react";

import {
  credits,
  multiplier,
  MAX_BET,
  type Game
} from "@/shared/contracts";

import { useCasino } from "./store";

import FairModal from "@/components/FairModal";
import RouletteTable from "@/components/RouletteTable";

const Scene = dynamic(
  () => import("@/components/Scene"),
  {
    ssr: false,
    loading: () => (
      <div className="fallback">Загрузка сцены...</div>
    )
  }
);

const navigation = [
  { id: "CRASH", name: "Crash", icon: Rocket },
  { id: "ROULETTE", name: "Roulette", icon: CircleDot },
  { id: "MINES", name: "Mines", icon: Gem },
  { id: "DICE", name: "Dice", icon: Dices }
] as const;

function Counter({ value }: { value: number }) {
  const [visible, setVisible] = useState(value);

  const current = useRef(value);

  useEffect(() => {
    const start = performance.now();
    const from = current.current;

    let frame = 0;

    function update(now: number) {
      const progress = Math.min(1, (now - start) / 420);
      const ease = 1 - (1 - progress) ** 3;

      current.current = Math.round(
        from + (value - from) * ease
      );

      setVisible(current.current);

      if (progress < 1) {
        frame = requestAnimationFrame(update);
      }
    }

    frame = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{credits(visible)}</>;
}

function Chat() {
  const chat = useCasino(s => s.chat);
  const feed = useCasino(s => s.feed);
  const send = useCasino(s => s.send);

  const [text, setText] = useState("");

  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({
      block: "nearest"
    });
  }, [chat]);

  return (
    <aside className="chat glass">
      <h3>
        <Radio size={16} />
        Live Wins
      </h3>

      <div className="live-list">
        {feed.length === 0 && (
          <p className="muted">Ожидаем первые выигрыши...</p>
        )}

        {feed.map((item, index) => (
          <div className="live-item" key={index}>
            <div>
              <strong>{item.name}</strong>
              <small>{item.game}</small>
            </div>

            <div>
              <strong className="positive">
                +{credits(item.payout)}
              </strong>

              <small>{multiplier(item.multiplier)}</small>
            </div>
          </div>
        ))}
      </div>

      <h3>
        <MessageCircle size={16} />
        Общий чат
      </h3>

      <div className="messages">
        {chat.map(item => (
          <div key={item.id} className="message">
            <strong>{item.name}</strong>
            <p>{item.text}</p>
          </div>
        ))}

        <div ref={bottom} />
      </div>

      <form
        className="row"
        onSubmit={event => {
          event.preventDefault();

          if (text.trim()) {
            send(text);
            setText("");
          }
        }}
      >
        <input
          value={text}
          maxLength={180}
          placeholder="Сообщение..."
          onChange={event => setText(event.target.value)}
        />

        <button className="icon-button" aria-label="Отправить">
          <Send size={18} />
        </button>
      </form>
    </aside>
  );
}

function Controls({
  game,
  amount,
  setAmount
}: {
  game: Game;
  amount: string;
  setAmount: (value: string) => void;
}) {
  const player = useCasino(s => s.player);
  const crash = useCasino(s => s.crash);
  const action = useCasino(s => s.action);
  const busy = useCasino(s => s.busy);
  const connected = useCasino(s => s.connected);

  const presentation = useCasino(
    s => s.presentation
  );

  const animating = Boolean(presentation);

  const [auto, setAuto] = useState("2.00");
  const [autoBet, setAutoBet] = useState(false);
  const [mineCount, setMineCount] = useState(3);
  const [face, setFace] = useState(1);

  const lastAuto = useRef("");

  const stake = Math.round(Number(amount) * 100);
  const autoValue = auto.trim()
    ? Math.round(Number(auto) * 100)
    : 0;

  useEffect(() => {
    if (
      !autoBet ||
      game !== "CRASH" ||
      !connected ||
      busy ||
      !player ||
      player.crashBet ||
      crash?.phase !== "WAITING" ||
      lastAuto.current === crash.roundId
    ) {
      return;
    }

    lastAuto.current = crash.roundId;

    void action({
      type: "crash",
      amount: stake,
      roundId: crash.roundId,
      autoCashout: autoValue
    }).then(ok => {
      if (!ok) setAutoBet(false);
    });
  }, [
    autoBet,
    game,
    connected,
    busy,
    player,
    crash?.phase,
    crash?.roundId,
    stake,
    autoValue,
    action
  ]);

  if (!player) return null;

  const blocked = busy || !connected || animating;

  const adjust = (factor: number) => {
    const value = Math.min(
      MAX_BET,
      player.balance,
      Math.max(10, Math.round((stake || 10) * factor))
    );

    setAmount((value / 100).toFixed(2));
  };

  return (
    <section className="controls glass">
      {game !== "ROULETTE" && (
        <div className="stake-box">
          <label>Размер ставки · DEMO</label>

          <div className="row">
            <input
              data-testid="stake-input"
              type="number"
              min="0.1"
              max="1000"
              step="0.1"
              value={amount}
              onChange={event => setAmount(event.target.value)}
            />

            <button
              className="secondary"
              onClick={() => adjust(0.5)}
            >
              ½
            </button>

            <button
              className="secondary"
              onClick={() => adjust(2)}
            >
              2×
            </button>

            <button
              className="secondary"
              onClick={() => {
                setAmount(
                  (Math.min(player.balance, MAX_BET) / 100).toFixed(2)
                );
              }}
            >
              Max
            </button>
          </div>
        </div>
      )}

      {game === "CRASH" && (
        <>
          <div className="auto-controls">
            <div>
              <label>Авто-вывод · ×</label>

              <input
                type="number"
                min="1.01"
                step="0.01"
                placeholder="Выкл."
                value={auto}
                onChange={event => setAuto(event.target.value)}
              />
            </div>

            <label className="check-label">
              <input
                type="checkbox"
                checked={autoBet}
                onChange={event => setAutoBet(event.target.checked)}
              />

              Авто-ставка
            </label>
          </div>

          {player.crashBet ? (
            <button
              className="primary large"
              disabled={blocked || crash?.phase !== "FLYING"}
              onClick={() => {
                if (crash) {
                  void action({
                    type: "cashout",
                    roundId: crash.roundId
                  });
                }
              }}
            >
              {crash?.phase === "FLYING"
                ? `Забрать ${credits(
                    Math.floor(
                      player.crashBet.amount *
                      crash.multiplier / 100
                    )
                  )}`
                : "Ставка принята"}
            </button>
          ) : (
            <button
              className="primary large"
              disabled={blocked || crash?.phase !== "WAITING"}
              onClick={() => {
                if (crash) {
                  void action({
                    type: "crash",
                    amount: stake,
                    roundId: crash.roundId,
                    autoCashout: autoValue
                  });
                }
              }}
            >
              {crash?.phase === "WAITING"
                ? "Сделать ставку"
                : "Следующий раунд"}
            </button>
          )}
        </>
      )}

      {game === "ROULETTE" && (
        <RouletteTable
          balance={player.balance}
          disabled={blocked}

          onSpin={positions =>
            action({
              type: "roulette",
              nonce: player.nonce,
              positions
            })
          }
        />
      )}

      {game === "MINES" && (
        <>
          <label>Количество мин: {mineCount}</label>

          <input
            data-testid="mines-count"
            type="range"
            min={1}
            max={24}
            value={player.mine?.mines ?? mineCount}
            disabled={Boolean(player.mine)}
            onChange={event => setMineCount(+event.target.value)}
          />

          {player.mine ? (
            <>
              <div className="row between">
                <span>
                  Открыто: {player.mine.opened.length}
                </span>

                <strong className="positive">
                  {multiplier(player.mine.multiplier)}
                </strong>
              </div>

              <button
                data-testid="mines-collect"
                className="primary large"
                disabled={blocked || !player.mine.opened.length}
                onClick={() => {
                  if (player.mine) {
                    void action({
                      type: "collect",
                      roundId: player.mine.roundId
                    });
                  }
                }}
              >
                Забрать{" "}
                {credits(Math.floor(
                  player.mine.amount *
                  player.mine.multiplier / 100
                ))}
              </button>
            </>
          ) : (
            <button
              data-testid="mines-start"
              className="primary large"
              disabled={blocked}
              onClick={() => {
                void action({
                  type: "mines",
                  amount: stake,
                  nonce: player.nonce,
                  mines: mineCount
                });
              }}
            >
              Начать партию
            </button>
          )}
        </>
      )}

      {game === "DICE" && (
        <>
          <label>Выберите грань · Выплата 5.94×</label>

          <div className="dice-buttons">
            {[1, 2, 3, 4, 5, 6].map(value => (
              <button
                key={value}
                className={
                  face === value
                    ? "secondary chosen"
                    : "secondary"
                }
                onClick={() => setFace(value)}
              >
                {value}
              </button>
            ))}
          </div>

          <button
            data-testid="dice-roll"
            className="primary large"
            disabled={blocked}

            onClick={() => {
              void action({
                type: "dice",
                amount: stake,
                nonce: player.nonce,
                face
              });
            }}
          >
            {animating
              ? "Бросок..."
              : "Бросить кубик"}
          </button>
        </>
      )}
    </section>
  );
}

export default function Casino() {
  const connect = useCasino(s => s.connect);

  const connected = useCasino(s => s.connected);
  const player = useCasino(s => s.player);

  const game = useCasino(s => s.game);
  const choose = useCasino(s => s.choose);

  const crash = useCasino(s => s.crash);

  const action = useCasino(s => s.action);

  const error = useCasino(s => s.error);
  const clearError = useCasino(s => s.clearError);

  const sound = useCasino(s => s.sound);
  const toggleSound = useCasino(s => s.toggleSound);

  const [fairOpen, setFairOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);

  const [amount, setAmount] = useState("10.00");

  useEffect(() => connect(), [connect]);

  useEffect(() => {
    if (!error) return;

    const timer = setTimeout(clearError, 5500);

    return () => clearTimeout(timer);
  }, [error, clearError]);

  const latest = player?.history.find(b => b.game === game);

  const presentation = useCasino(
    s => s.presentation
  );

  const finishPresentation = useCasino(
    s => s.finishPresentation
  );

  const presentedBet =
    presentation?.bet.game === game
      ? presentation.bet
      : undefined;

  const presentationId = presentedBet?.id;

  const completeAnimation = useCallback(() => {
    if (presentationId) {
      finishPresentation(presentationId);
    }
  }, [presentationId, finishPresentation]);

  useEffect(() => {
    if (!presentationId) return;

    const timeout = window.setTimeout(
      completeAnimation,
      18000
    );

    return () => clearTimeout(timeout);
  }, [presentationId, completeAnimation]);

  const seconds = crash
    ? Math.max(0, (crash.startsAt - crash.serverTime) / 1000)
    : 0;

  return (
    <div className="app">
      <header className="header glass">
        <div className="brand">
          <Orbit size={30} />
          <span>
            NEON<span className="positive">ORBIT</span>
          </span>
        </div>

        <div className="balance" data-testid="balance">
          <Wallet size={18} />

          <strong>
            <Counter value={player?.balance ?? 0} />
          </strong>

          <small>DEMO</small>

          <button
            className="faucet"
            data-testid="faucet"
            title="Пополнить демо-баланс на 1 000 кредитов"
            disabled={!connected}
            onClick={() => void action({ type: "faucet" })}
          >
            <Plus size={20} />
          </button>
        </div>

        <div className="row header-actions">
          <button
            className="icon-button"
            aria-label="Звук"
            onClick={() => void toggleSound()}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>

          <button
            className="icon-button"
            title="Provably Fair"
            onClick={() => setFairOpen(true)}
          >
            <ShieldCheck />
          </button>

          <button
            className="icon-button"
            title="Live-чат"
            onClick={() => setChatOpen(v => !v)}
          >
            <MessageCircle />
          </button>

          <div
            className="profile"
            data-testid="profile"
          >
            {player?.name ?? "Подключение"}
          </div>
        </div>
      </header>

      <div className={`workspace ${chatOpen ? "" : "no-chat"}`}>
        <nav className="sidebar glass">
          <small className="muted nav-caption">ORIGINALS</small>

          {navigation.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                data-testid={`nav-${item.id}`}
                className={`nav-button ${game === item.id ? "active" : ""}`}
                onClick={() => choose(item.id)}
              >
                <Icon size={20} />
                {item.name}
              </button>
            );
          })}

          <div className="sidebar-footer">
            <div className="connection">
              <span className={connected ? "dot online" : "dot"} />
              {connected ? "Подключено" : "Переподключение"}
            </div>

            <p className="muted">
              Только виртуальные кредиты.
              Без денежных операций.
            </p>
          </div>
        </nav>

        <main className="main">
          <div className="game-heading">
            <div>
              <small>NEON ORBIT ORIGINALS</small>

              <h1>
                {navigation.find(item => item.id === game)?.name}
              </h1>
            </div>

            <span className="demo-badge">DEMO MODE</span>
          </div>

          {game === "CRASH" && (
            <div className="history-strip">
              {crash?.history.map(item => (
                <button
                  key={item.id}
                  className={
                    item.multiplier >= 1000
                      ? "badge epic"
                      : item.multiplier >= 200
                        ? "badge good"
                        : "badge"
                  }
                  onClick={() => setFairOpen(true)}
                >
                  {multiplier(item.multiplier)}
                </button>
              ))}
            </div>
          )}

          <div className="stage glass">
            <Scene
              key={game}
              game={game}
              crash={crash}
              latest={presentedBet ?? latest}
              mine={player?.mine ?? null}
              onComplete={
                presentedBet
                  ? completeAnimation
                  : undefined
              }
              onCell={cell => {
                if (!player?.mine) return;

                void action({
                  type: "reveal",
                  roundId: player.mine.roundId,
                  revision: player.mine.opened.length,
                  cell
                });
              }}
            />

            {game === "CRASH" && (
              <div className="crash-overlay">
                {crash?.phase === "WAITING" ? (
                  <>
                    <span>СТАРТ ЧЕРЕЗ</span>
                    <strong>{seconds.toFixed(1)} с</strong>
                  </>
                ) : (
                  <>
                    <span>
                      {crash?.phase === "CRASHED"
                        ? "CRASHED"
                        : "В ПОЛЁТЕ"}
                    </span>

                    <strong
                      className={
                        crash?.phase === "CRASHED"
                          ? "danger"
                          : "positive"
                      }
                    >
                      {multiplier(crash?.multiplier ?? 100)}
                    </strong>
                  </>
                )}
              </div>
            )}

            {presentation && (
              <div
                className="animation-status"
                data-testid="animation-active"
              >
                <span className="animation-spinner" />

                {presentation.bet.game === "ROULETTE"
                  ? "Колесо вращается"
                  : presentation.bet.game === "DICE"
                    ? "Бросок кубика"
                    : "Раскрытие поля"}
              </div>
            )}

            {game !== "CRASH" &&
              latest &&
              !presentation &&
              !(game === "MINES" && player?.mine) && (
              <div
                className="result-pill"
                data-testid="game-result"
              >
                {game !== "MINES" && (
                  <span>Выпало: {latest.outcome}</span>
                )}

                <strong
                  className={latest.payout ? "positive" : "danger"}
                >
                  {latest.payout
                    ? `+${credits(latest.payout)}`
                    : "Нет выигрыша"}
                </strong>
              </div>
            )}

            {!connected && (
              <div
                className="offline"
                data-testid="offline"
              >
                Восстановление соединения...
              </div>
            )}
          </div>

          <Controls
            key={game}
            game={game}
            amount={amount}
            setAmount={setAmount}
          />

          <section className="history glass">
            <h3>Мои последние ставки</h3>

            <div className="history-table">
              <div className="history-row history-head">
                <span>Игра</span>
                <span>Ставка</span>
                <span>Коэф.</span>
                <span>Выплата</span>
              </div>

              {player?.history.slice(0, 10).map(bet => (
                <button
                  key={bet.id}
                  className="history-row"
                  onClick={() => setFairOpen(true)}
                >
                  <span>{bet.game}</span>
                  <span>{credits(bet.amount)}</span>
                  <span>{multiplier(bet.multiplier)}</span>

                  <span
                    className={bet.payout ? "positive" : "muted"}
                  >
                    {credits(bet.payout)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </main>

        {chatOpen && <Chat />}
      </div>

      {fairOpen && (
        <FairModal onClose={() => setFairOpen(false)} />
      )}

      {error && (
        <div role="alert" className="toast">
          {error}

          <button onClick={clearError}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
