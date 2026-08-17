import { ArrowLeft, ShieldOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { env } from "@/app/config/env";
import { routes } from "@/shared/constants/routes";
import { SupportLink } from "@/shared/ui/SupportLink/SupportLink";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "./UnauthorizedPage.module.css";

export default function UnauthorizedPage() {
  const navigate = useNavigate();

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
            onClick={() => navigate(routes.clientDashboard)}
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Retour au tableau de bord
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
