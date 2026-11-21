import { ArrowLeft, ShieldOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { env } from "@/app/config/env";
import { useProject } from "@/app/providers/useProject";
import { useAuth } from "@/features/auth/session/useAuth";
import {
  getDashboardPathForRole,
  isProjectScopedRole,
} from "@/shared/constants/navigation";
import { routes } from "@/shared/constants/routes";
import { SupportLink } from "@/shared/ui/SupportLink/SupportLink";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "./UnauthorizedPage.module.css";

export default function UnauthorizedPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { currentProject } = useProject();
  const needsProjectSelection =
    isAuthenticated && isProjectScopedRole(user?.role) && !currentProject;
  const dashboardPath = getDashboardPathForRole(user?.role);
  const returnPath =
    !isAuthenticated ||
    !user ||
    needsProjectSelection ||
    dashboardPath === routes.unauthorized
      ? routes.login
      : dashboardPath;

  return (
    <main className={styles.page}>
      <div className={styles.themeToggle}>
        <ThemeToggle />
      </div>
      <section className={styles.panel} aria-labelledby="unauthorized-title">
        <div className={styles.iconWrap}>
          <ShieldOff size={28} aria-hidden="true" />
        </div>
        <span className={styles.badge}>Accès refusé</span>
        <h1 id="unauthorized-title">Cette page n’est pas accessible</h1>
        <p>
          Votre rôle ne dispose pas des permissions nécessaires pour consulter
          cette section. Si cela vous semble incorrect, contactez votre
          administrateur.
        </p>
        <div className={styles.actions}>
          <button
            className={styles.primaryAction}
            type="button"
            onClick={() => navigate(returnPath, { replace: true })}
          >
            <ArrowLeft size={17} aria-hidden="true" />
            {needsProjectSelection
              ? "Choisir un projet"
              : isAuthenticated
                ? "Retour au tableau de bord"
                : "Retour à la connexion"}
          </button>
          <SupportLink
            href={env.supportUrl}
            variant="action"
            className={styles.secondaryAction}
          />
        </div>
      </section>
    </main>
  );
}
