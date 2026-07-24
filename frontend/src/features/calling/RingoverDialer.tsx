import { CircleAlert, LoaderCircle, Phone, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import RingoverSDK from "ringover-sdk";
import styles from "@/portals/commercial/dashboard/CommercialDashboardPage.module.css";

type RingoverDialerProps = {
  contactName: string;
  phone: string;
  onClose: () => void;
};

type DialerStatus = "loading" | "loaded" | "ready" | "error";

function toE164Candidate(phone: string) {
  return phone.trim().replace(/[^\d+]/g, "");
}

export function RingoverDialer({
  contactName,
  phone: displayPhone,
  onClose,
}: RingoverDialerProps) {
  const reactId = useId();
  const containerId = `ringover-dialer-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState<DialerStatus>("loading");
  const phone = toE164Candidate(displayPhone);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  useEffect(() => {
    let active = true;
    let sdk: RingoverSDK | null = null;
    const updateStatus = (nextStatus: DialerStatus) => {
      if (active) {
        setStatus(nextStatus);
      }
    };

    try {
      sdk = new RingoverSDK({
        container: containerId,
        type: "relative",
        size: "auto",
        border: false,
        animation: false,
        trayicon: false,
        backgroundColor: "transparent",
      });

      const prepareDialer = () => {
        updateStatus("ready");
        sdk?.changePage("dialer");
        sdk?.dial(phone);
      };

      sdk.on("dialerReady", prepareDialer);
      sdk.on("login", prepareDialer);

      const iframe = sdk.generate();

      if (!(iframe instanceof HTMLIFrameElement)) {
        throw new Error("L’iframe Ringover n’a pas pu être générée.");
      }

      iframe.title = `Dialer Ringover pour ${contactName}`;
      iframe.allow =
        "microphone; autoplay; clipboard-read; clipboard-write";
      iframe.addEventListener("load", () => updateStatus("loaded"), {
        once: true,
      });
      iframe.addEventListener("error", () => updateStatus("error"), {
        once: true,
      });
    } catch {
      queueMicrotask(() => updateStatus("error"));
    }

    return () => {
      active = false;
      sdk?.off();
      sdk?.destroy();
    };
  }, [containerId, contactName, phone]);

  return createPortal(
    <>
      <button
        type="button"
        className={styles.ringoverBackdrop}
        aria-label="Fermer le dialer Ringover"
        onClick={onClose}
      />
      <section
        className={styles.ringoverModal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ringover-dialer-title"
      >
        <header className={styles.ringoverHeader}>
          <span className={styles.ringoverLogo} aria-hidden="true">
            <Phone size={18} />
          </span>
          <div className={styles.ringoverHeading}>
            <span>Appel avec Ringover</span>
            <h2 id="ringover-dialer-title">{contactName}</h2>
          </div>
          <span
            className={`${styles.ringoverStatus} ${
              status === "ready" ? styles.ringoverStatusReady : ""
            }`}
          >
            {status === "ready" ? "SDK prêt" : "Prototype"}
          </span>
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.ringoverClose}
            aria-label="Fermer le dialer"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>

        <div className={styles.ringoverContact}>
          <span>Numéro du lead</span>
          <strong>{displayPhone}</strong>
        </div>

        <div className={styles.ringoverSdkShell}>
          <div
            id={containerId}
            className={styles.ringoverSdkFrame}
            aria-label="Interface Ringover intégrée"
          />
          {status === "loading" && (
            <div className={styles.ringoverLoading} aria-live="polite">
              <LoaderCircle size={22} aria-hidden="true" />
              Chargement du SDK Ringover…
            </div>
          )}
          {status === "error" && (
            <div className={styles.ringoverError} role="alert">
              <CircleAlert size={24} aria-hidden="true" />
              <strong>Le dialer est indisponible</strong>
              <span>Impossible de charger l’iframe Ringover.</span>
            </div>
          )}
        </div>

        <footer className={styles.ringoverNotice}>
          <CircleAlert size={15} aria-hidden="true" />
          <span>
            Intégration SDK en mode prototype. Une connexion Ringover sera
            nécessaire pour passer réellement l’appel.
          </span>
        </footer>
      </section>
    </>,
    document.body,
  );
}
