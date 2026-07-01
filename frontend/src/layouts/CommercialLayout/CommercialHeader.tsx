import { useTenant } from "@/app/providers/useTenant";
import styles from "../portalLayout.module.css";

export function CommercialHeader() {
  const { currentTenant } = useTenant();

  return (
    <header className={styles.header}>
      <p className={styles.headerTitle}>Espace commercial</p>
      <span className={styles.headerMeta}>{currentTenant?.name}</span>
    </header>
  );
}
