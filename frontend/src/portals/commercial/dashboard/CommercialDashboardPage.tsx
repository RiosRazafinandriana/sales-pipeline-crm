import styles from "@/portals/client/dashboard/ClientDashboardPage.module.css";

export default function CommercialDashboardPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Tableau de bord commercial</h1>
          <p>Suivi des leads, devis et relances assignés.</p>
        </div>
      </header>
    </section>
  );
}
