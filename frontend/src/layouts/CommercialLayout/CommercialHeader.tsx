import styles from "../portalLayout.module.css";

export function CommercialHeader() {
  return (
    <header className={styles.header}>
      <p className={styles.headerTitle}>Espace commercial</p>
      <span className={styles.headerMeta}>Pipeline commercial</span>
    </header>
  );
}
