import styles from "../portalLayout.module.css";

export function AdminHeader() {
  return (
    <header className={styles.header}>
      <p className={styles.headerTitle}>Administration</p>
      <span className={styles.headerMeta}>Gestion globale SaaS</span>
    </header>
  );
}
