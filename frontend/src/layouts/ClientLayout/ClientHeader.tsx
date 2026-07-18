import { useProject } from "@/app/providers/useProject";
import styles from "../portalLayout.module.css";

export function ClientHeader() {
  const { currentProject } = useProject();

  return (
    <header className={styles.header}>
      <p className={styles.headerTitle}>Espace client</p>
      <span className={styles.headerMeta}>{currentProject?.name}</span>
    </header>
  );
}
