import styles from "./DashboardPage.module.css";
import LeadsTable from "./components/LeadsTable/LeadsTable";
import StatsGrid from "./components/StatsGrid/StatsGrid";

export default function DashboardPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Tableau de bord</h1>
          <p>Vue d'ensemble de vos performances commerciales</p>
        </div>

        <button className={styles.reportButton} type="button">
          Report
        </button>
      </header>

      <StatsGrid />
      <LeadsTable />
    </section>
  );
}
