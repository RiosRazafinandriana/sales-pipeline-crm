import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function DevisDetailsPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Détail devis</h1>
          <p>Vue détaillée du devis sélectionné.</p>
        </div>
      </header>
    </section>
  );
}
