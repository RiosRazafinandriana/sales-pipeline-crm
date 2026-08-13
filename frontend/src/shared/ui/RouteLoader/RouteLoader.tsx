import styles from "./RouteLoader.module.css";

type RouteLoaderProps = {
  message?: string;
};

export default function RouteLoader({
  message = "Chargement de la page…",
}: RouteLoaderProps) {
  return (
    <div className={styles.container} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
