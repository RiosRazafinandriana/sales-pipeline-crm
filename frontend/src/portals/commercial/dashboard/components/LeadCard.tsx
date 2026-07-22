import { Building2 } from "lucide-react";
import type { KeyboardEvent } from "react";
import type { CommercialLead } from "../commercialDashboard.types";
import styles from "../CommercialDashboardPage.module.css";

type LeadCardProps = {
  lead: CommercialLead;
  onOpen: (lead: CommercialLead) => void;
};

const priorityClass = {
  Basse: styles.priorityLow,
  Moyenne: styles.priorityMedium,
  Haute: styles.priorityHigh,
};

export function LeadCard({ lead, onOpen }: LeadCardProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen(lead);
    }
  };

  return (
    <article
      className={styles.leadCard}
      tabIndex={0}
      role="button"
      aria-label={`Ouvrir la fiche de ${lead.company}`}
      onClick={() => onOpen(lead)}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.leadCardHeader}>
        <strong>{lead.company}</strong>
        <span
          className={`${styles.priorityBadge} ${priorityClass[lead.priority]}`}
          title={`Priorité ${lead.priority.toLowerCase()}`}
        >
          {lead.priority.slice(0, 1)}
        </span>
      </div>

      <div className={styles.leadMeta}>
        <span className={styles.countryCode}>{lead.countryCode}</span>
        <span>{lead.country}</span>
      </div>

      <div className={styles.leadMeta}>
        <Building2 size={11} aria-hidden="true" />
        <span>{lead.source}</span>
      </div>

      <p className={styles.leadAction}>{lead.action}</p>

      {lead.responseLabel ? (
        <p className={styles.responseLabel}>{lead.responseLabel}</p>
      ) : (
        <span className={styles.scoreBadge}>Score {lead.score}</span>
      )}
    </article>
  );
}
