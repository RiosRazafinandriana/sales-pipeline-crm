import styles from "./Header.module.css";

export default function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.search}>
        <i className="ti ti-search" aria-hidden="true" />
        <span>Rechercher</span>
      </div>

      <span className={styles.title}>CRM</span>
    </header>
  );
}
