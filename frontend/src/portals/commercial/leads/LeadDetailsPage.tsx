import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function LeadDetailsPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Détail lead</h1>
          <p>Vue détaillée du lead sélectionné.</p>
        </div>
      </header>
    </section>
  );
}
