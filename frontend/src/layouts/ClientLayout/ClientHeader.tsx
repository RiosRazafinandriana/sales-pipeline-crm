import { useProject } from "@/app/providers/useProject";
import { useAuth } from "@/features/auth/session/useAuth";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "../portalLayout.module.css";

export function ClientHeader() {
  const { currentProject } = useProject();
  const { user } = useAuth();

  return (
    <header className={styles.header}>
      <div className={styles.headerHeading}>
        <h1>Tableau de bord</h1>
        <p>Suivez votre performance commerciale en un coup d’œil.</p>
      </div>
      <div className={styles.headerActions}>
        <span className={styles.headerMeta}>{currentProject?.name}</span>
        <ThemeToggle compact />
        <div className={styles.headerProfile}>
          <span className={styles.headerAvatar}>
            {(user?.email ?? "CL").slice(0, 2).toUpperCase()}
          </span>
          <span className={styles.headerProfileCopy}>
            <strong>{user?.email ?? "Client"}</strong>
            <small>Client</small>
          </span>
        </div>
      </div>
    </header>
  );
}
