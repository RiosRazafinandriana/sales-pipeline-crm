import { useLocation } from "react-router-dom";
import { useProject } from "@/app/providers/useProject";
import { useAuth } from "@/features/auth/session/useAuth";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "../portalLayout.module.css";

const routeHeadings = {
  dashboard: {
    title: "Tableau de bord",
    subtitle: "Suivez votre performance commerciale en un coup d’œil.",
  },
  automations: {
    title: "Automatisation",
    subtitle: "Visualisez le traitement appliqué à vos leads.",
  },
} as const;

export function ClientHeader() {
  const { currentProject } = useProject();
  const { user } = useAuth();
  const { pathname } = useLocation();
  const routeKey = pathname.split("/")[2] as keyof typeof routeHeadings;
  const heading = routeHeadings[routeKey] ?? routeHeadings.dashboard;

  return (
    <header className={styles.header}>
      <div className={styles.headerHeading}>
        <h1>{heading.title}</h1>
        <p>{heading.subtitle}</p>
      </div>
      <div className={styles.headerActions}>
        <span className={styles.headerMeta}>{currentProject?.name}</span>
        <ThemeToggle compact />
        <div className={styles.headerProfile}>
          <span className={styles.headerAvatar}>
            {(user?.email ?? "RE").slice(0, 2).toUpperCase()}
          </span>
          <span className={styles.headerProfileCopy}>
            <strong>{user?.email ?? "Responsable"}</strong>
            <small>Responsable</small>
          </span>
        </div>
      </div>
    </header>
  );
}
