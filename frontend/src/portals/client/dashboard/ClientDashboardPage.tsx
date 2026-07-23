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
          <ScaleLoader color="var(--brand-gold)" />
        </div>
      )}

      <div className={loading ? styles.blurredContent : ""}>
        <div className={styles.contextBar}>
          <div>
            <span>Vue d’ensemble</span>
            <p>Les indicateurs clés de votre activité commerciale.</p>
          </div>

          <button className={styles.reportButton} type="button">
            Générer un rapport
          </button>
        </div>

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
