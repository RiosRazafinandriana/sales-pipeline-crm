import styles from "./ClientDashboardPage.module.css";
import ActivityChart from "./widgets/ActivityChart/ActivityChart";
import LeadsTable from "./widgets/LeadsTable/LeadsTable";
import PipelineChart from "./widgets/PipelineChart/PipelineChart";
import SummaryPanel from "./widgets/SummaryPanel/SummaryPanel";
import StatsGrid from "./widgets/StatsGrid/StatsGrid";
import { ScaleLoader } from "react-spinners";
import { useState } from "react";

export default function ClientDashboardPage() {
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
