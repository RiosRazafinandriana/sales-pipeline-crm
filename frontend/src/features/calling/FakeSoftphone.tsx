import { Delete, Mic, MicOff, Phone, PhoneOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./FakeSoftphone.module.css";

type FakeSoftphoneProps = {
  contactName: string;
  phone: string;
  onCancel: () => void;
  onFinished: (result: { durationSeconds: number }) => void;
};

type CallState = "ready" | "ringing" | "connected";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

function formatDuration(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function FakeSoftphone({
  contactName,
  phone,
  onCancel,
  onFinished,
}: FakeSoftphoneProps) {
  const [callState, setCallState] = useState<CallState>("ready");
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const connectedAtRef = useRef<number | null>(null);
  const connectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (connectTimerRef.current !== null) {
        window.clearTimeout(connectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (callState !== "connected") return;
    const timer = window.setInterval(() => {
      const connectedAt = connectedAtRef.current ?? Date.now();
      setElapsed(Math.max(0, Math.floor((Date.now() - connectedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callState]);

  const startCall = () => {
    setCallState("ringing");
    connectTimerRef.current = window.setTimeout(() => {
      connectedAtRef.current = Date.now();
      setCallState("connected");
    }, 1200);
  };

  const finishCall = () => {
    const durationSeconds = connectedAtRef.current
      ? Math.max(0, Math.round((Date.now() - connectedAtRef.current) / 1000))
      : 0;
    onFinished({ durationSeconds });
  };

  return createPortal(
    <div className={styles.backdrop}>
      <section
        className={styles.softphone}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fake-softphone-title"
      >
        <header className={styles.header}>
          <div>
            <small>Softphone de démonstration</small>
            <strong>Monetiq Flow</strong>
          </div>
          <button
            type="button"
            aria-label="Annuler l’appel"
            disabled={callState !== "ready"}
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.contact}>
          <span className={styles.avatar}>{contactName.slice(0, 1).toUpperCase()}</span>
          <h2 id="fake-softphone-title">{contactName}</h2>
          <p>{phone}</p>
          <strong className={styles.status} aria-live="polite">
            {callState === "ready"
              ? "Prêt à appeler"
              : callState === "ringing"
                ? "Appel en cours…"
                : formatDuration(elapsed)}
          </strong>
        </div>

        {keypadOpen && (
          <div className={styles.keypad} aria-label="Clavier téléphonique">
            {KEYS.map((key) => (
              <button type="button" key={key} aria-label={`Touche ${key}`}>
                {key}
              </button>
            ))}
          </div>
        )}

        <div className={styles.controls}>
          {callState === "ready" ? (
            <button type="button" className={styles.callButton} onClick={startCall}>
              <Phone size={22} />
              Démarrer l’appel
            </button>
          ) : (
            <>
              <button
                type="button"
                className={styles.secondaryButton}
                aria-pressed={muted}
                onClick={() => setMuted((current) => !current)}
              >
                {muted ? <MicOff size={20} /> : <Mic size={20} />}
                {muted ? "Réactiver" : "Muet"}
              </button>
              <button type="button" className={styles.hangupButton} onClick={finishCall}>
                <PhoneOff size={22} />
                Raccrocher
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                aria-pressed={keypadOpen}
                onClick={() => setKeypadOpen((current) => !current)}
              >
                <Delete size={20} />
                Clavier
              </button>
            </>
          )}
        </div>

        <footer>
          Démonstration uniquement : aucun appel téléphonique réel n’est émis.
        </footer>
      </section>
    </div>,
    document.body,
  );
}
