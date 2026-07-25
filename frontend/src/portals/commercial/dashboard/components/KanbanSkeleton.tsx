import { KANBAN_STAGES } from "../commercialDashboard.constants";
import styles from "../CommercialDashboardPage.module.css";

/**
 * Skeleton placeholder matching the real Kanban board layout (same column
 * count, same card sizing) so there's no layout shift once the leads load.
 */
export function KanbanSkeleton() {
  return (
    <div className={styles.kanbanBoard} aria-hidden="true">
      {KANBAN_STAGES.map((stage) => (
        <div
          key={stage.id}
          className={`${styles.kanbanColumn} ${
            stage.tone === "success"
              ? styles.kanbanColumnSuccess
              : styles.kanbanColumnWarning
          }`}
        >
          <header className={styles.columnHeader}>
            <span
              className={`${styles.skeletonBar} ${styles.skeletonColumnTitle}`}
            />
            <span className={styles.skeletonCircle} />
          </header>

          <div className={styles.columnCards}>
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className={styles.skeletonCard}>
                <div className={styles.skeletonCardHeader}>
                  <div className={styles.skeletonCardIdentity}>
                    <span
                      className={`${styles.skeletonBar} ${styles.skeletonBarLg}`}
                    />
                    <span
                      className={`${styles.skeletonBar} ${styles.skeletonBarSm}`}
                    />
                  </div>
                </div>
                <div className={styles.skeletonCardFooter}>
                  <span className={styles.skeletonScoreCircle} />
                  <span className={styles.skeletonActions}>
                    {Array.from({ length: 4 }).map((__, actionIndex) => (
                      <span
                        key={actionIndex}
                        className={styles.skeletonActionDot}
                      />
                    ))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
