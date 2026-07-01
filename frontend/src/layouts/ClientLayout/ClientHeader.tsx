import { useTenant } from "@/app/providers/useTenant";
import styles from "../portalLayout.module.css";

export function ClientHeader() {
  const { currentTenant } = useTenant();

  return (
    <header className={styles.header}>
      <p className={styles.headerTitle}>Espace client</p>
      <span className={styles.headerMeta}>{currentTenant?.name}</span>
    </header>
  );
}
