import { useState } from "react";
import { Bell, Search } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/session/useAuth";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "../portalLayout.module.css";

const routeHeadings = {
  dashboard: {
    title: "Mes actions commerciales",
    subtitle: "Priorisez ce qui demande votre attention, sans rien oublier.",
  },
  leads: {
    title: "Leads",
    subtitle: "Retrouvez et qualifiez vos prospects.",
  },
  devis: {
    title: "Devis",
    subtitle: "Préparez et suivez vos propositions commerciales.",
  },
  automations: {
    title: "Automatisations",
    subtitle: "Orchestrez vos relances commerciales.",
  },
} as const;

export function CommercialHeader() {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const routeKey = pathname.split("/")[2] as keyof typeof routeHeadings;
  const heading = routeHeadings[routeKey] ?? routeHeadings.dashboard;
  const email = user?.email ?? "commercial@monetiqflow.fr";
  const displayName = email
    .split("@")[0]
    .split(/[._-]/)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase()}${part.slice(1)}`)
    .join(" ");

  const focusPageSearch = () => {
    document.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };

  return (
    <header className={`${styles.header} ${styles.commercialHeader}`}>
      <div className={styles.headerHeading}>
        <h1>{heading.title}</h1>
        <p>{heading.subtitle}</p>
      </div>

      <div className={styles.headerActions}>
        <ThemeToggle compact />
        {routeKey === "dashboard" && (
          <button
            className={styles.headerIconButton}
            type="button"
            aria-label="Rechercher"
            onClick={focusPageSearch}
          >
            <Search size={18} />
          </button>
        )}

        <div className={styles.notificationWrap}>
          <button
            className={styles.headerIconButton}
            type="button"
            aria-label="Notifications"
            aria-expanded={notificationsOpen}
            onClick={() => setNotificationsOpen((value) => !value)}
          >
            <Bell size={18} />
            <span className={styles.notificationDot}>3</span>
          </button>
          {notificationsOpen && (
            <div className={styles.notificationPanel} role="status">
              <strong>3 actions à surveiller</strong>
              <span>Deux relances et un devis arrivent à échéance.</span>
            </div>
          )}
        </div>

        <div className={styles.headerProfile}>
          <span className={styles.headerAvatar}>
            {displayName.slice(0, 2).toUpperCase() || "CM"}
          </span>
          <span className={styles.headerProfileCopy}>
            <strong>{displayName || "Commercial"}</strong>
            <small>Commercial</small>
          </span>
        </div>
      </div>
    </header>
  );
}
