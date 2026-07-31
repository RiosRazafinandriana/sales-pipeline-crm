import { useEffect, useState } from "react";
import styles from "./MonetiqBootLoader.module.css";

interface MonetiqBootLoaderProps {
  loading: boolean;
  message?: string;
  minimumDuration?: number;
  onExited?: () => void;
}

export default function MonetiqBootLoader({
  loading,
  message = "Préparation de votre espace",
  minimumDuration = 600,
  onExited,
}: MonetiqBootLoaderProps) {
  const [minimumReached, setMinimumReached] = useState(false);
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMinimumReached(true);
    }, minimumDuration);

    return () => window.clearTimeout(timer);
  }, [minimumDuration]);

  useEffect(() => {
    if (!loading && minimumReached && !leaving) {
      const timer = window.setTimeout(() => {
        setLeaving(true);
      }, 0);

      return () => window.clearTimeout(timer);
    }
  }, [leaving, loading, minimumReached]);

  useEffect(() => {
    if (leaving) {
      const timer = window.setTimeout(() => {
        setVisible(false);
        onExited?.();
      }, 450);

      return () => window.clearTimeout(timer);
    }
  }, [leaving, onExited]);

  if (!visible) {
    return null;
  }

  return (
    <div
      className={`${styles.loader} ${leaving ? styles.leaving : ""}`}
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className={styles.grid} aria-hidden="true" />
      <div className={styles.greenGlow} aria-hidden="true" />
      <div className={styles.goldGlow} aria-hidden="true" />

      <div className={styles.content}>
        <div className={styles.logoStage} aria-hidden="true">
          <div className={styles.logoAura} />

          <svg
            className={styles.logo}
            viewBox="0 0 260 230"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="loaderDarkGreen" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#0ca06a" />
                <stop offset="100%" stopColor="#035438" />
              </linearGradient>

              <linearGradient id="loaderDeepInk" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#123a36" />
                <stop offset="100%" stopColor="#061714" />
              </linearGradient>

              <linearGradient id="loaderGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffd568" />
                <stop offset="55%" stopColor="#f4bd42" />
                <stop offset="100%" stopColor="#c98b17" />
              </linearGradient>

              <filter
                id="loaderGoldGlow"
                x="-50%"
                y="-50%"
                width="200%"
                height="200%"
              >
                <feGaussianBlur stdDeviation="3.5" result="blur" />

                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <g className={styles.inkPart}>
              <path
                d="M26 30 L115 88 L88 113 L55 91 L55 198 L26 178 Z"
                fill="url(#loaderDeepInk)"
              />

              <path
                d="M58 108 L105 139 L83 160 L58 144 Z"
                fill="url(#loaderDeepInk)"
              />
            </g>

            <g className={styles.greenPart}>
              <path
                d="M112 88 L218 28 L218 66 L120 121 L83 98 Z"
                fill="url(#loaderDarkGreen)"
              />

              <path
                d="M79 161 C115 200 161 207 225 189"
                fill="none"
                stroke="url(#loaderDarkGreen)"
                strokeWidth="24"
                strokeLinecap="round"
              />
            </g>

            <g filter="url(#loaderGoldGlow)">
              <path
                className={`${styles.chartBar} ${styles.bar1}`}
                d="M116 139 L139 126 L139 178 L116 168 Z"
                fill="url(#loaderGold)"
              />

              <path
                className={`${styles.chartBar} ${styles.bar2}`}
                d="M153 111 L178 96 L178 185 L153 177 Z"
                fill="url(#loaderGold)"
              />

              <path
                className={`${styles.chartBar} ${styles.bar3}`}
                d="M190 82 L218 65 L218 188 L190 183 Z"
                fill="url(#loaderGold)"
              />
            </g>

            <path
              className={styles.flowStroke}
              d="M38 192 C92 223 158 228 228 198"
              fill="none"
              stroke="#f4bd42"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className={styles.brand}>
          <span className={styles.brandMain}>Monetiq</span>
          <span className={styles.brandFlow}>Flow</span>
        </div>

        <p className={styles.tagline}>CENTRE DE PILOTAGE COMMERCIAL</p>

        <div className={styles.status}>
          <span>{message}</span>

          <span className={styles.dots} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>

        <div className={styles.progress} aria-hidden="true">
          <div className={styles.progressBase} />
          <div className={styles.progressFill} />
          <div className={styles.progressHead} />
        </div>
      </div>
    </div>
  );
}
