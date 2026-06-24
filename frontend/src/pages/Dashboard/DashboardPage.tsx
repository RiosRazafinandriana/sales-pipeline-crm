import styles from "./DashboardPage.module.css";
import LeadsTable from "./components/LeadsTable/LeadsTable";
import StatsGrid from "./components/StatsGrid/StatsGrid";
import { CalendarDays, ChevronDown } from "lucide-react";

export default function DashboardPage() {
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Tableau de bord</h1>
          <p>Vue d'ensemble de vos performances commerciales</p>
        </div>

        <button className={styles.dateRange} type="button">
          <CalendarDays size={14} />
          <span>12 mai - 11 juin 2024</span>
          <ChevronDown size={14} />
        </button>
      </header>

      <StatsGrid />
      <LeadsTable />
    </section>
  );
}
