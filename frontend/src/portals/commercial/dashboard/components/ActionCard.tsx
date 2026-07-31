import {
  CalendarClock,
  CalendarDays,
  Ellipsis,
  FileText,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  Star,
} from "lucide-react";
import { useState } from "react";
import type {
  ActionCategory,
  CommercialAction,
  CommercialLead,
  LeadBadge,
} from "../commercialDashboard.types";
import { LeadBadgeStrip } from "./LeadBadges";
import {
  getCompactActionContext,
  getCompactActionStatusLabel,
  getScoreBand,
} from "../commercialActionPresentation";
import styles from "../CommercialActionsPage.module.css";

const CATEGORY_ICONS = {
  call: Phone,
  quote: FileText,
  "follow-up": RefreshCw,
  response: Mail,
  appointment: CalendarDays,
  other: Sparkles,
} satisfies Record<ActionCategory, typeof Phone>;

type ActionCardProps = {
  action: CommercialAction;
  lead: CommercialLead;
  onPrimary: (lead: CommercialLead, action: CommercialAction) => void;
  onOpenDetails: (lead: CommercialLead) => void;
  onSecondary: (
    lead: CommercialLead,
    action: CommercialAction,
    label: string,
  ) => void;
  badges: LeadBadge[];
  currentUserId: string;
};

export function ActionCard({
  action,
  lead,
  onPrimary,
  onOpenDetails,
  onSecondary,
  badges,
  currentUserId,
}: ActionCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const Icon = CATEGORY_ICONS[action.category];
  const isLockedByOther = Boolean(
    lead.treatment && lead.treatment.userId !== currentUserId,
  );
  const isOwnedByCurrentUser = lead.treatment?.userId === currentUserId;
  const scoreBand = getScoreBand(lead.score);
  const treatmentTitle = lead.treatment
    ? isOwnedByCurrentUser
      ? "En traitement par vous"
      : `En traitement par ${lead.treatment.userName}`
    : undefined;

  return (
    <article
      className={styles.actionCard}
      data-tone={action.tone}
      data-treatment={lead.treatment ? "active" : undefined}
      title={treatmentTitle}
      aria-labelledby={`action-${action.id}`}
    >
      <div className={styles.actionCardAccent} aria-hidden="true" />

      <header className={styles.actionCardHeader}>
        <span className={styles.actionStatus}>
          <Icon size={13} aria-hidden="true" />
          {getCompactActionStatusLabel(action)}
        </span>
        <span className={styles.actionCardMeta}>
          <span className={styles.deadline} data-bucket={action.bucket}>
            <CalendarClock size={12} aria-hidden="true" />
            {action.deadlineLabel}
          </span>
        </span>
      </header>

      <button
        type="button"
        className={styles.actionIdentity}
        onClick={() => onOpenDetails(lead)}
      >
        <span>
          <strong id={`action-${action.id}`}>{lead.company}</strong>
        </span>
        <span
          className={styles.score}
          data-band={scoreBand}
          title={`Score commercial : ${lead.score}/100`}
        >
          {lead.isPriority && <Star size={11} fill="currentColor" />}
          {lead.score}
        </span>
      </button>

      <p className={styles.cardContext}>{getCompactActionContext(action, lead)}</p>

      <LeadBadgeStrip badges={badges} limit={2} />

      <footer className={styles.actionCardFooter}>
        <button
          type="button"
          className={styles.primaryAction}
          disabled={isLockedByOther}
          onClick={() => onPrimary(lead, action)}
        >
          <Icon size={15} aria-hidden="true" />
          {isLockedByOther ? "Action verrouillée" : action.primaryLabel}
        </button>

        <div className={styles.cardMenuWrap}>
          <button
            type="button"
            className={styles.moreButton}
            aria-label={`Plus d’actions pour ${lead.company}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <Ellipsis size={18} />
          </button>

          {menuOpen && (
            <div className={styles.cardMenu} role="menu">
              {action.secondaryActions.map((label) => (
                <button
                  key={label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSecondary(lead, action, label);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </footer>
    </article>
  );
}
