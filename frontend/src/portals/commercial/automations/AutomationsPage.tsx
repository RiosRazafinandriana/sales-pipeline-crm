import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function AutomationsPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Automatisations</h1>
          <p>Suivi des automatisations liées aux leads commerciaux.</p>
        </div>
      </header>
    </section>
  );
}
