"use client";

import { useState } from "react";

import {
  X,
  ShieldCheck,
  Copy
} from "lucide-react";

import { useCasino } from "@/client/store";
import { hash, verifyProof } from "@/shared/fair";

import type { FairProof } from "@/shared/contracts";

export default function FairModal({
  onClose
}: {
  onClose: () => void;
}) {
  const player = useCasino(s => s.player);
  const crash = useCasino(s => s.crash);

  const verify = useCasino(s => s.verify);
  const action = useCasino(s => s.action);

  const [seed, setSeed] = useState(
    player?.clientSeed ?? ""
  );

  const [round, setRound] = useState("");
  const [proof, setProof] = useState<FairProof | null>(null);
  const [expected, setExpected] = useState("");

  const [error, setError] = useState("");

  if (!player) return null;

  async function inspect(id: string) {
    setError("");
    setProof(null);
    setExpected("");

    try {
      const result = await verify(id);

      setProof(result);

      const key = result.game === "CRASH"
        ? `fair:crash:${result.id}`
        : `fair:${player?.id}:${result.nonce}`;

      setExpected(localStorage.getItem(key) ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка проверки");
    }
  }

  const valid = proof ? verifyProof(proof) : false;

  const committed = proof &&
    expected.length === 64 &&
    expected.toLowerCase() === proof.commitment;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <section
        className="modal glass"
        role="dialog"
        aria-modal="true"
        aria-label="Provably Fair"
        onClick={event => event.stopPropagation()}
      >
        <div className="row between">
          <h2 className="row">
            <ShieldCheck />
            Provably Fair
          </h2>

          <button className="icon-button" onClick={onClose}>
            <X />
          </button>
        </div>

        <p className="muted">
          Перед ставкой сохраните хэш Server Seed.
          После завершения раунда сравните его с раскрытым секретом.
        </p>

        <label>Следующий Server Seed Hash</label>

        <div className="hash">
          {player.commitment}

          <button
            className="icon-button"
            onClick={() => {
              void navigator.clipboard.writeText(player.commitment);
            }}
          >
            <Copy size={16} />
          </button>
        </div>

        <label>Client Seed · nonce {player.nonce}</label>

        <div className="row">
          <input
            value={seed}
            maxLength={64}
            onChange={event => setSeed(event.target.value)}
          />

          <button
            className="secondary"
            onClick={() => {
              void action({ type: "seed", seed });
            }}
          >
            Сменить
          </button>
        </div>

        <label>Текущий Crash Hash</label>

        <div className="hash">
          {crash?.commitment}
        </div>

        <label>История раундов</label>

        <div className="proof-list">
          {player.history.map(bet => (
            <button
              key={bet.id}
              className="secondary"
              onClick={() => {
                setRound(bet.roundId);
                void inspect(bet.roundId);
              }}
            >
              {bet.game} · {bet.roundId.slice(-6)}
            </button>
          ))}

          {crash?.history.map(item => (
            <button
              key={item.id}
              className="secondary"
              onClick={() => {
                setRound(item.id);
                void inspect(item.id);
              }}
            >
              Crash {(item.multiplier / 100).toFixed(2)}×
            </button>
          ))}
        </div>

        <div className="row">
          <input
            placeholder="Round ID"
            value={round}
            onChange={event => setRound(event.target.value)}
          />

          <button
            className="primary"
            onClick={() => void inspect(round)}
          >
            Проверить
          </button>
        </div>

        {error && <p className="danger">{error}</p>}

        {proof && (
          <div className="proof-result">
            <label>Раскрытый Server Seed</label>
            <div className="hash">{proof.serverSeed}</div>

            <label>Вычисленный SHA-256</label>
            <div className="hash">{hash(proof.serverSeed)}</div>

            <label>Предварительно сохранённый хэш</label>

            <input
              value={expected}
              onChange={event => setExpected(event.target.value)}
              placeholder="Вставьте исходный хэш"
            />

            <p>Client Seed: {proof.clientSeed}</p>
            <p>Nonce: {proof.nonce}</p>

            <p>
              Результат:{" "}
              {proof.game === "MINES"
                ? proof.mines?.join(", ")
                : proof.game === "CRASH"
                  ? `${(proof.outcome / 100).toFixed(2)}×`
                  : proof.outcome}
            </p>

            <strong className={valid ? "positive" : "danger"}>
              {valid
                ? "Результат соответствует алгоритму"
                : "Результат не соответствует алгоритму"}
            </strong>

            <p className={committed ? "positive" : "warning"}>
              {committed
                ? "Предварительный хэш подтверждён"
                : expected
                  ? "Предварительный хэш не совпадает"
                  : "Предварительный хэш не сохранён"}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
