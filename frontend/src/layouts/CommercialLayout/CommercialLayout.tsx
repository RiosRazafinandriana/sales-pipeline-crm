import { Outlet } from "react-router-dom";
import { CommercialHeader } from "./CommercialHeader";
import { CommercialSidebar } from "./CommercialSidebar";
import styles from "../portalLayout.module.css";

export function CommercialLayout() {
  return (
    <div className={styles.shell}>
      <CommercialSidebar />
      <div className={styles.content}>
        <CommercialHeader />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
