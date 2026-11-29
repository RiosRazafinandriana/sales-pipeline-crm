import {
  AlarmClock,
  CalendarClock,
  CalendarDays,
  Check,
  CircleDot,
  Clock3,
  Ellipsis,
  FileText,
  LoaderCircle,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  Star,
} from "lucide-react";
import { useRef, useState } from "react";
import type {
  ActionCategory,
  CommercialAction,
  CommercialLead,
  LeadBadge,
} from "../commercialDashboard.types";
import { LeadBadgeStrip } from "./LeadBadges";
import {
  getCompactActionStatusLabel,
  getScoreBand,
} from "../commercialActionPresentation";
import styles from "../CommercialActionsPage.module.css";
import {
  getCommercialLeadActionDefinition,
  resolveCommercialLeadAction,
  resolveCommercialLeadActionByPrimaryKind,
} from "../commercialActionRegistry";
import type { PipelineCardMeta } from "../commercialPipelineMeta";

const CATEGORY_ICONS = {
  call: Phone,
  reminder: AlarmClock,
  quote: FileText,
  "follow-up": RefreshCw,
  response: Mail,
  appointment: CalendarDays,
  other: Sparkles,
} satisfies Record<ActionCategory, typeof Phone>;

type ActionCardProps = {
  action: CommercialAction;
  lead: CommercialLead;
  onPrimary: (
    lead: CommercialLead,
    action: CommercialAction,
    sourceRect?: DOMRect,
  ) => void | Promise<void>;
  onOpenDetails: (lead: CommercialLead) => void;
  onSecondary: (
    lead: CommercialLead,
    action: CommercialAction,
    label: string,
  ) => void;
  badges: LeadBadge[];
  currentUserId: string;
  isPrimaryPending?: boolean;
  isPrimaryConfirmed?: boolean;
  isArriving?: boolean;
  displayMeta?: PipelineCardMeta;
};

export function ActionCard({
  action,
  lead,
  onPrimary,
  onOpenDetails,
  onSecondary,
  badges,
  currentUserId,
  isPrimaryPending = false,
  isPrimaryConfirmed = false,
  isArriving = false,
  displayMeta,
}: ActionCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const Icon = CATEGORY_ICONS[action.category];
  const isLockedByOther = Boolean(
    lead.treatment && lead.treatment.userId !== currentUserId,
  );
  const isOwnedByCurrentUser = lead.treatment?.userId === currentUserId;
  const primaryActionId = resolveCommercialLeadActionByPrimaryKind(
    action.primaryKind,
  );
  const primaryNeedsTreatment = primaryActionId
    ? getCommercialLeadActionDefinition(primaryActionId).treatmentPolicy !==
      "none"
    : true;
  const isPrimaryBlocked = isLockedByOther && primaryNeedsTreatment;
  const scoreBand = getScoreBand(lead.score);
  const treatmentTitle = lead.treatment
    ? isOwnedByCurrentUser
      ? "En traitement par vous"
      : `En traitement par ${lead.treatment.userName}`
    : undefined;
  const MetaIcon =
    displayMeta?.kind === "relative"
      ? Clock3
      : displayMeta?.kind === "state"
        ? CircleDot
        : CalendarClock;

  return (
    <article
      ref={cardRef}
      data-lead-card-id={lead.id}
      className={styles.actionCard}
      data-tone={action.tone}
      data-treatment={lead.treatment ? "active" : undefined}
      data-transition-state={
        isArriving
          ? "arriving"
          : isPrimaryConfirmed
            ? "confirmed"
            : isPrimaryPending
              ? "pending"
              : undefined
      }
      title={treatmentTitle}
      aria-labelledby={`action-${action.id}`}
    >
      <div className={styles.actionCardAccent} aria-hidden="true" />

      <header className={styles.actionCardHeader}>
        <span className={styles.actionStatus}>
          <Icon size={13} aria-hidden="true" />
          <span>{getCompactActionStatusLabel(action)}</span>
        </span>
        <span className={styles.actionCardMeta}>
          <span
            className={styles.deadline}
            data-bucket={action.bucket}
            data-meta-kind={displayMeta?.kind}
            title={displayMeta?.label ?? action.deadlineLabel}
          >
            <MetaIcon size={12} aria-hidden="true" />
            <span>{displayMeta?.label ?? action.deadlineLabel}</span>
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

      <p className={styles.cardContext}>{action.contextLabel}</p>

      <LeadBadgeStrip badges={badges} limit={2} />

      <footer className={styles.actionCardFooter}>
        <button
          type="button"
          className={styles.primaryAction}
          data-state={
            isPrimaryConfirmed
              ? "confirmed"
              : isPrimaryPending
                ? "pending"
                : undefined
          }
          disabled={isPrimaryBlocked || isPrimaryPending || isPrimaryConfirmed}
          aria-busy={isPrimaryPending}
          onClick={() =>
            onPrimary(
              lead,
              action,
              cardRef.current?.getBoundingClientRect(),
            )
          }
        >
          <span className={styles.primaryActionIcon} aria-hidden="true">
            {isPrimaryPending ? (
              <LoaderCircle size={15} />
            ) : isPrimaryConfirmed ? (
              <Check size={15} />
            ) : (
              <Icon size={15} />
            )}
          </span>
          <span className={styles.primaryActionLabel}>
            {isPrimaryBlocked
              ? "Action verrouillée"
              : isPrimaryPending
                ? "Prise en charge..."
                : isPrimaryConfirmed
                  ? "Lead pris en charge"
                  : action.primaryLabel}
          </span>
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
              {action.secondaryActions.map((label) => {
                const actionId = resolveCommercialLeadAction(label);
                const isBlocked = Boolean(
                  isLockedByOther &&
                    actionId &&
                    getCommercialLeadActionDefinition(actionId)
                      .treatmentPolicy !== "none",
                );
                return (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    disabled={isBlocked}
                    onClick={() => {
                      setMenuOpen(false);
                      onSecondary(lead, action, label);
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </footer>
    </article>
  );
}
