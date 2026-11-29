import { useState } from "react";
import { Bell, Search } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/session/useAuth";
import { useProject } from "@/app/providers/useProject";
import { useFollowUps } from "@/features/follow-ups/api/follow-ups.queries";
import { SettingsTabs } from "@/portals/commercial/settings/SettingsTabs";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "../portalLayout.module.css";

const routeHeadings = {
  dashboard: {
    title: "Pipeline commercial",
    subtitle: "Suivez vos opportunités et traitez vos priorités du jour.",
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
  settings: {
    title: "Paramètres",
    subtitle: "Configurez vos devis, vos comptes e-mail et vos modèles de messages.",
  },
} as const;

export function CommercialHeader() {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { currentProject } = useProject();
  const followUps = useFollowUps(currentProject?.id);
  const pendingFollowUps = (followUps.data ?? []).filter((followUp) =>
    ["pending_approval", "sending"].includes(followUp.status),
  ).length;
  const routeKey = pathname.split("/")[2] as keyof typeof routeHeadings;
  const heading = routeHeadings[routeKey] ?? routeHeadings.dashboard;
  const isSettings = routeKey === "settings";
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
    <header
      className={`${styles.header} ${styles.commercialHeader} ${
        isSettings ? styles.settingsHeader : ""
      }`}
    >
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
            {pendingFollowUps > 0 && (
              <span className={styles.notificationDot}>{pendingFollowUps}</span>
            )}
          </button>
          {notificationsOpen && (
            <div className={styles.notificationPanel} role="status">
              <strong>
                {pendingFollowUps > 0
                  ? `${pendingFollowUps} relance${pendingFollowUps > 1 ? "s" : ""} à valider`
                  : "Aucune relance en attente"}
              </strong>
              <span>
                {pendingFollowUps > 0
                  ? "Ouvrez la page Relances pour contrôler les messages avant envoi."
                  : "Votre file de validation est à jour."}
              </span>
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

      {isSettings && (
        <div className={styles.settingsNavigation}>
          <SettingsTabs placement="header" />
        </div>
      )}
    </header>
  );
}
