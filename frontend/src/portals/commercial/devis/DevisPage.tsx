import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function DevisPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Devis</h1>
          <p>Suivi des devis commerciaux.</p>
        </div>
      </header>
    </section>
  );
}
