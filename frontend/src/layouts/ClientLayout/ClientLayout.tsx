import { Outlet } from "react-router-dom";
import { ClientHeader } from "./ClientHeader";
import { ClientSidebar } from "./ClientSidebar";
import styles from "../portalLayout.module.css";

export function ClientLayout() {
  return (
    <div className={styles.shell}>
      <ClientSidebar />
      <div className={styles.content}>
        <ClientHeader />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
