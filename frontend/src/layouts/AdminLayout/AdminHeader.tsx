import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/features/auth/session/useAuth";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "../portalLayout.module.css";

export function AdminHeader() {
  const { user } = useAuth();

  return (
    <header className={styles.header}>
      <div className={styles.headerHeading}>
        <h1>Administration</h1>
        <p>Supervisez les comptes, les accès et les espaces de travail.</p>
      </div>
      <div className={styles.headerActions}>
        <span className={styles.headerMeta}>
          <ShieldCheck size={13} aria-hidden="true" /> Gestion globale SaaS
        </span>
        <ThemeToggle compact />
        <div className={styles.headerProfile}>
          <span className={styles.headerAvatar}>AD</span>
          <span className={styles.headerProfileCopy}>
            <strong>{user?.email ?? "Administrateur"}</strong>
            <small>Administrateur</small>
          </span>
        </div>
      </div>
    </header>
  );
}
