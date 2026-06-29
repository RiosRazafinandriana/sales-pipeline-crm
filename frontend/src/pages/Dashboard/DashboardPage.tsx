import styles from "./DashboardPage.module.css";
import ActivityChart from "./components/ActivityChart/ActivityChart";
import LeadsTable from "./components/LeadsTable/LeadsTable";
import PipelineChart from "./components/PipelineChart/PipelineChart";
import SummaryPanel from "./components/SummaryPanel/SummaryPanel";
import StatsGrid from "./components/StatsGrid/StatsGrid";
import { ScaleLoader } from "react-spinners";
import { useState } from "react";

export default function DashboardPage() {
  const [statsLoading, setStatsLoading] = useState<boolean>(true);
  const [leadsLoading, setLeadsLoading] = useState<boolean>(true);

  const loading = statsLoading || leadsLoading;

  return (
    <section className={styles.page}>
      {loading && (
        <div className={styles.loaderOverlay}>
          <ScaleLoader color="#f5bc18" />
        </div>
      )}

      <div className={loading ? styles.blurredContent : ""}>
        <header className={styles.header}>
          <div>
            <h1>Tableau de bord</h1>
            <p>Vue d'ensemble de vos performances commerciales</p>
          </div>

          <button className={styles.reportButton} type="button">
            Report
          </button>
        </header>

        <StatsGrid onLoadingChange={setStatsLoading} />
        <LeadsTable onLoadingChange={setLeadsLoading} />

        <div className={styles.analyticsGrid}>
          <PipelineChart />
          <ActivityChart />
          <SummaryPanel />
        </div>
      </div>
    </section>
  );
}
