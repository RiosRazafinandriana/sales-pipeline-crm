import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Download,
  Eye,
  FileCheck2,
  FileText,
  History,
  LoaderCircle,
  LockKeyhole,
  Mail,
  HandCoins,
  MessageCircle,
  MessageSquareText,
  Phone,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Unlock,
  UserRoundCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { resolvePublicQuoteShareUrl } from "@/features/quotes/lib/publicQuoteUrl";
import {
  buildLeadActivityTimeline,
  groupActivitiesByPeriod,
} from "../commercialActivityTimeline";
import {
  getCallOutcomeLabel,
  getCurrentReminder,
  getLatestCall,
  getLeadCallOutcome,
  getCallContextLabel,
} from "../commercialInteractionModel";
import {
  CommercialLeadAction,
  COMMERCIAL_LEAD_ACTIONS,
  getCommercialLeadActionDefinition,
  resolveCommercialLeadActionByPrimaryKind,
  supportsCommercialLeadAction,
  type CommercialLeadActionDefinition,
} from "../commercialActionRegistry";
import type {
  CommercialAction,
  CommercialLead,
  LeadActivityType,
  LeadBadge,
  LeadComment,
} from "../commercialDashboard.types";
import { BadgePicker, LeadBadgePill } from "./LeadBadges";
import styles from "../CommercialActionsPage.module.css";
import type { FollowUpTask } from "@/features/follow-ups/model/follow-up.types";
import { buildFollowUpTaskBadges } from "../commercialBadgeEngine";

const STATUS_LABELS: Record<string, string> = {
  nouveau: "Nouveau",
  en_qualification: "Intéressé / En qualification",
  devis_a_envoyer: "Devis à envoyer",
  a_recontacter: "À recontacter",
  devis_envoyé: "Devis envoyé",
  a_repondu: "A répondu",
  a_relancer: "À relancer",
  acquis: "Acquis",
  perdu: "Perdu",
};

const ACTIVITY_ICONS = {
  lead: Sparkles,
  call: Phone,
  message: Mail,
  quote: FileText,
  consultation: Eye,
  payment: HandCoins,
  reminder: RefreshCw,
  appointment: CalendarClock,
  milestone: CheckCircle2,
  comment: MessageSquareText,
} satisfies Record<LeadActivityType, typeof Sparkles>;

type LeadDetailsDialogProps = {
  lead: CommercialLead;
  action: CommercialAction | null;
  initialSection: "history" | null;
  systemBadges: LeadBadge[];
  customBadges: LeadBadge[];
  assignedBadgeIds: string[];
  followUpTasks: FollowUpTask[];
  comments: LeadComment[];
  commentsLoading: boolean;
  commentsError: boolean;
  interactionsLoading: boolean;
  interactionsError: boolean;
  isCommentPending: boolean;
  downloadingQuoteId: string | null;
  currentUserId: string;
  currentUserName: string;
  onClose: () => void;
  onPrimary: (lead: CommercialLead, action: CommercialAction) => void;
  availableActions: CommercialLeadActionDefinition[];
  onCommercialAction: (action: CommercialLeadActionDefinition) => void;
  onTogglePriority: (lead: CommercialLead) => void;
  onToggleTreatment: (lead: CommercialLead) => void;
  onAddComment: (content: string) => void;
  onToggleBadge: (badgeId: string) => void;
  onCreateBadge: (label: string, color: string) => void;
  onRetryInteractions: () => void;
  onDownloadQuote: () => void;
  publicQuoteLinkLoading: boolean;
};

function getInitials(value: string): string {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getCallTranscript(
  lead: CommercialLead,
  activityId: string,
): string | null {
  const latestCall = getLatestCall(lead);
  if (!latestCall || activityId !== `interaction-${latestCall.id}`) return null;

  const customTranscript =
    lead.customFields.transcription_appel ??
    lead.customFields.call_transcription ??
    lead.customFields.call_transcript ??
    lead.customFields.dernier_resume_appel;

  if (typeof customTranscript === "string" && customTranscript.trim()) {
    return customTranscript.trim();
  }
  return null;
}

export function LeadDetailsDialog({
  lead,
  action,
  initialSection,
  systemBadges,
  customBadges,
  assignedBadgeIds,
  followUpTasks,
  comments,
  commentsLoading,
  commentsError,
  interactionsLoading,
  interactionsError,
  isCommentPending,
  downloadingQuoteId,
  currentUserId,
  currentUserName,
  onClose,
  onPrimary,
  availableActions,
  onCommercialAction,
  onTogglePriority,
  onToggleTreatment,
  onAddComment,
  onToggleBadge,
  onCreateBadge,
  onRetryInteractions,
  onDownloadQuote,
  publicQuoteLinkLoading,
}: LeadDetailsDialogProps) {
  const [comment, setComment] = useState("");
  const [linkCopyState, setLinkCopyState] = useState<
    "idle" | "copied" | "error"
  >("idle");
  const [openedTranscriptId, setOpenedTranscriptId] = useState<string | null>(
    null,
  );
  const historySectionRef = useRef<HTMLElement>(null);
  const activities = useMemo(
    () => buildLeadActivityTimeline(lead, comments),
    [comments, lead],
  );
  const activityGroups = useMemo(
    () => groupActivitiesByPeriod(activities),
    [activities],
  );
  const latestCall = getLatestCall(lead);
  const latestReminder = getCurrentReminder(lead);
  const reminderAt =
    lead.leadStatus === "a_recontacter"
      ? latestReminder?.plannedAt ?? lead.reminderAt
      : undefined;
  const callOutcome = getLeadCallOutcome(lead);
  const assignedCustomBadges = customBadges.filter((badge) =>
    assignedBadgeIds.includes(badge.id),
  );
  const followUpBadges = buildFollowUpTaskBadges(lead, followUpTasks);
  const allBadges = [
    ...systemBadges,
    ...followUpBadges,
    ...assignedCustomBadges,
  ];
  const isOwnedByCurrentUser = lead.treatment?.userId === currentUserId;
  const isLockedByOther = Boolean(lead.treatment && !isOwnedByCurrentUser);
  const showAppointmentButton =
    action?.primaryKind !== "prepare-appointment" &&
    supportsCommercialLeadAction(CommercialLeadAction.PlanAppointment, lead);
  const showPrimaryAction = Boolean(action);
  const primaryActionId = resolveCommercialLeadActionByPrimaryKind(
    action?.primaryKind,
  );
  const primaryNeedsTreatment = primaryActionId
    ? getCommercialLeadActionDefinition(primaryActionId).treatmentPolicy !==
      "none"
    : true;
  const isPrimaryBlocked = isLockedByOther && primaryNeedsTreatment;
  const appointmentAction =
    COMMERCIAL_LEAD_ACTIONS[CommercialLeadAction.PlanAppointment];
  const publicQuoteShareUrl = resolvePublicQuoteShareUrl(lead.quote?.publicUrl);
  const visibleCustomFields = Object.entries(lead.customFields).slice(0, 6);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  useEffect(() => {
    if (initialSection !== "history" || interactionsLoading) return;

    const animationFrame = window.requestAnimationFrame(() => {
      historySectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });

    return () => window.cancelAnimationFrame(animationFrame);
  }, [initialSection, interactionsLoading, lead.id]);

  const submitComment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = comment.trim();
    if (!content || isCommentPending) return;
    onAddComment(content);
    setComment("");
  };

  const copyPublicQuoteLink = async () => {
    if (!publicQuoteShareUrl) return;

    try {
      await navigator.clipboard.writeText(publicQuoteShareUrl);
      setLinkCopyState("copied");
      window.setTimeout(() => setLinkCopyState("idle"), 1800);
    } catch {
      setLinkCopyState("error");
      window.setTimeout(() => setLinkCopyState("idle"), 2200);
    }
  };

  return (
    <div className={styles.detailsLayer}>
      <button
        type="button"
        className={styles.detailsBackdrop}
        aria-label="Fermer la fiche"
        onClick={onClose}
      />
      <section
        className={styles.trelloDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-dialog-title"
      >
        <header className={styles.trelloHeader}>
          <span className={styles.trelloLeadIcon}>
            {getInitials(lead.company)}
          </span>
          <div>
            <span>
              Fiche commerciale ·{" "}
              {STATUS_LABELS[lead.leadStatus] ?? lead.leadStatus}
            </span>
            <h2 id="lead-dialog-title">{lead.company}</h2>
            <p>
              {lead.source} · Score {lead.score}/100
            </p>
          </div>
          <div className={styles.trelloHeaderActions}>
            <button
              type="button"
              className={
                lead.isPriority
                  ? styles.priorityHeaderButtonActive
                  : styles.priorityHeaderButton
              }
              onClick={() => onTogglePriority(lead)}
              aria-label={
                lead.isPriority ? "Retirer la priorité" : "Marquer prioritaire"
              }
            >
              <Star
                size={15}
                fill={lead.isPriority ? "currentColor" : "none"}
              />
              <span>
                {lead.isPriority ? "Prioritaire" : "Marquer prioritaire"}
              </span>
            </button>
            <button
              type="button"
              className={
                isOwnedByCurrentUser
                  ? styles.treatmentButtonOwned
                  : isLockedByOther
                    ? styles.treatmentButtonLocked
                    : ""
              }
              onClick={() => onToggleTreatment(lead)}
              disabled={isLockedByOther}
              aria-label={
                isOwnedByCurrentUser
                  ? "Libérer le lead"
                  : isLockedByOther
                    ? `En traitement par ${lead.treatment?.userName}`
                    : "Démarrer le traitement"
              }
            >
              {isOwnedByCurrentUser ? (
                <Unlock size={15} />
              ) : (
                <LockKeyhole size={15} />
              )}
              <span>
                {isOwnedByCurrentUser
                  ? "Libérer le lead"
                  : isLockedByOther
                    ? `En traitement par ${lead.treatment?.userName}`
                    : "Démarrer le traitement"}
              </span>
            </button>
            <button
              type="button"
              className={styles.trelloCloseButton}
              aria-label="Fermer"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {lead.treatment && (
          <div
            className={styles.treatmentBanner}
            data-owned={isOwnedByCurrentUser}
          >
            <UserRoundCheck size={15} />
            <span>
              {isOwnedByCurrentUser
                ? `Traitement en cours par vous (${currentUserName}). Les autres utilisateurs voient la carte réservée.`
                : `${lead.treatment.userName} traite actuellement ce lead. Les actions sont temporairement verrouillées.`}
            </span>
          </div>
        )}

        <div className={styles.trelloBody}>
          <main className={styles.trelloMain}>
            <section className={styles.cardBadgesSection}>
              <div className={styles.sectionTitleRow}>
                <h3>Badges</h3>
                <BadgePicker
                  systemBadges={systemBadges}
                  customBadges={customBadges}
                  assignedBadgeIds={assignedBadgeIds}
                  onToggleBadge={onToggleBadge}
                  onCreateBadge={onCreateBadge}
                />
              </div>
              <div className={styles.detailsBadgeList}>
                {allBadges.length > 0 ? (
                  allBadges.map((badge) => (
                    <LeadBadgePill
                      key={badge.id}
                      badge={badge}
                      removable={badge.source === "custom"}
                      onRemove={
                        badge.source === "custom"
                          ? () => onToggleBadge(badge.id)
                          : undefined
                      }
                    />
                  ))
                ) : (
                  <span className={styles.noBadgeText}>
                    Aucun badge sur cette carte.
                  </span>
                )}
              </div>
            </section>

            <section className={styles.detailsOverview}>
              <div className={styles.detailsScorePanel}>
                <div
                  className={styles.scoreGauge}
                  style={
                    {
                      "--score": `${lead.score * 3.6}deg`,
                    } as CSSProperties
                  }
                >
                  <span>{lead.score}</span>
                </div>
                <div>
                  <strong>Score commercial</strong>
                  <span>{lead.priority} priorité</span>
                </div>
              </div>

              <section className={styles.nextActionPanel}>
                <span>
                  {action ? "Actions recommandées" : "Action disponible"}
                </span>
                <strong>{action?.contextLabel ?? "Planifier un RDV"}</strong>
                <p>
                  {action?.reason ??
                    "Ajoutez un rendez-vous découverte, commercial ou closing."}
                </p>
                <div className={styles.nextActionButtons}>
                  {showPrimaryAction && action && (
                    <button
                      type="button"
                      disabled={isPrimaryBlocked}
                      onClick={() => onPrimary(lead, action)}
                    >
                      {isPrimaryBlocked
                        ? "Action verrouillée"
                        : action.primaryLabel}
                      <ArrowRight size={14} />
                    </button>
                  )}
                  {showAppointmentButton && (
                    <button
                      type="button"
                      className={styles.appointmentActionButton}
                      disabled={
                        isLockedByOther &&
                        appointmentAction.treatmentPolicy !== "none"
                      }
                      onClick={() => onCommercialAction(appointmentAction)}
                    >
                      <CalendarClock size={14} />
                      {appointmentAction.label}
                    </button>
                  )}
                </div>
              </section>
            </section>

            {reminderAt && (
              <section
                className={styles.reminderSummary}
                data-outcome={callOutcome ?? "unknown"}
              >
                <span className={styles.reminderSummaryIcon}>
                  <CalendarClock size={20} />
                </span>
                <div className={styles.reminderSummaryMain}>
                  <span>Prochain rappel</span>
                  <strong>{formatDate(reminderAt)}</strong>
                  <p>
                    {latestReminder?.content?.trim() ||
                      latestCall?.content?.trim() ||
                      "Reprendre contact avec ce prospect."}
                  </p>
                </div>
                <div className={styles.reminderSummaryOrigin}>
                  <span>{getCallOutcomeLabel(callOutcome)}</span>
                  <small>{getCallContextLabel(lead)}</small>
                </div>
              </section>
            )}

            {availableActions.length > 0 && (
              <section className={styles.detailsActionMenu}>
                <div className={styles.sectionTitleRow}>
                  <h3>Autres actions</h3>
                </div>
                <div className={styles.detailsActionButtons}>
                  {availableActions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={
                        isLockedByOther && item.treatmentPolicy !== "none"
                      }
                      onClick={() => onCommercialAction(item)}
                    >
                      {item.label}
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className={styles.detailsSection}>
              <h3>Informations utiles</h3>
              <div className={styles.contactGrid}>
                <a href={`tel:${lead.phone}`}>
                  <Phone size={16} />
                  <span>
                    <small>Téléphone</small>
                    <strong>{lead.phone || "À compléter"}</strong>
                  </span>
                </a>
                <a href={`mailto:${lead.email}`}>
                  <Mail size={16} />
                  <span>
                    <small>E-mail</small>
                    <strong>{lead.email || "À compléter"}</strong>
                  </span>
                </a>
              </div>
              {visibleCustomFields.length > 0 && (
                <dl className={styles.detailsList}>
                  {visibleCustomFields.map(([key, value]) => (
                    <div key={key}>
                      <dt>{key.replaceAll("_", " ")}</dt>
                      <dd>{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            {lead.quote && (
              <section className={styles.detailsSection}>
                <h3>Devis actif</h3>
                <button
                  type="button"
                  className={styles.detailsQuote}
                  onClick={onDownloadQuote}
                >
                  <span>
                    <FileCheck2 size={18} />
                  </span>
                  <div>
                    <strong>{lead.quote.number}</strong>
                    <small>{lead.quote.status}</small>
                  </div>
                  {downloadingQuoteId === lead.quote.id ? (
                    <LoaderCircle size={17} className={styles.spin} />
                  ) : (
                    <Download size={17} />
                  )}
                </button>
                {publicQuoteShareUrl ? (
                  <div className={styles.detailsQuoteLinkPanel}>
                    <div className={styles.detailsQuoteLinkHeader}>
                      <div>
                        <strong>Lien public de consultation</strong>
                        <p>
                          Partagez cette URL avec le client. Elle permet
                          d’ouvrir, consulter et signer le devis.
                        </p>
                      </div>
                      <span className={styles.detailsQuoteLinkBadge}>
                        URL sécurisée
                      </span>
                    </div>
                    <div className={styles.detailsQuoteLinkRow}>
                      <input
                        className={styles.detailsQuoteLinkField}
                        type="text"
                        value={publicQuoteShareUrl}
                        readOnly
                        aria-label="Lien public du devis"
                      />
                      <button
                        type="button"
                        className={styles.detailsQuoteCopy}
                        onClick={copyPublicQuoteLink}
                      >
                        {linkCopyState === "copied"
                          ? "Copié"
                          : linkCopyState === "error"
                            ? "Erreur de copie"
                            : "Copier"}
                      </button>
                      <a
                        className={styles.detailsQuoteLink}
                        href={`/commercial/devis/${lead.quote.id}/preview`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Prévisualiser
                      </a>
                    </div>
                  </div>
                ) : publicQuoteLinkLoading ? (
                  <div className={styles.detailsQuoteLinkLoading}>
                    <LoaderCircle size={15} className={styles.spin} />
                    <span>Préparation du lien public sécurisé...</span>
                  </div>
                ) : null}
              </section>
            )}

            <section ref={historySectionRef} className={styles.historySection}>
              <div className={styles.historyHeading}>
                <span>
                  <History size={17} />
                </span>
                <div>
                  <h3>Historique des actions</h3>
                  <p>
                    Appels, messages, devis, décisions, rappels et rendez-vous.
                  </p>
                </div>
                <span>
                  {interactionsLoading ? (
                    <LoaderCircle size={13} className={styles.spin} />
                  ) : (
                    activities.length
                  )}
                </span>
              </div>

              {interactionsLoading ? (
                <div className={styles.historyState}>
                  <LoaderCircle size={18} className={styles.spin} />
                  <div>
                    <strong>Chargement de l’historique complet</strong>
                    <span>Les données du lead arrivent…</span>
                  </div>
                </div>
              ) : interactionsError ? (
                <div className={styles.historyState} data-error="true">
                  <CircleAlert size={18} />
                  <div>
                    <strong>Historique indisponible</strong>
                    <span>
                      La carte reste accessible. Vous pouvez réessayer.
                    </span>
                  </div>
                  <button type="button" onClick={onRetryInteractions}>
                    Réessayer
                  </button>
                </div>
              ) : (
                <div className={styles.activityGroups}>
                  {activityGroups.map((group, index) => (
                    <details key={group.id} open={index < 2}>
                      <summary>
                        <span>{group.label}</span>
                        <span>{group.activities.length}</span>
                        <ChevronDown size={15} />
                      </summary>
                      <div className={styles.activityTimeline}>
                        {group.activities.map((activity) => {
                          const Icon = ACTIVITY_ICONS[activity.type];
                          const transcript =
                            activity.type === "call"
                              ? getCallTranscript(lead, activity.id)
                              : null;
                          return (
                            <article key={activity.id}>
                              <span
                                className={styles.activityIcon}
                                data-type={activity.type}
                              >
                                <Icon size={14} />
                              </span>
                              <div>
                                <header>
                                  <strong>{activity.title}</strong>
                                  <time>{formatDate(activity.createdAt)}</time>
                                </header>
                                <p>{activity.description}</p>
                                {activity.recordingUrl && (
                                  <audio controls preload="none" src={activity.recordingUrl}>
                                    Votre navigateur ne peut pas lire cet enregistrement.
                                  </audio>
                                )}
                                {activity.metadata &&
                                  activity.metadata.length > 0 && (
                                    <div>
                                      {activity.metadata.map((value) => (
                                        <span key={value}>{value}</span>
                                      ))}
                                    </div>
                                  )}
                                {transcript && (
                                  <>
                                    <button
                                      type="button"
                                      className={styles.transcriptButton}
                                      onClick={() =>
                                        setOpenedTranscriptId((current) =>
                                          current === activity.id
                                            ? null
                                            : activity.id,
                                        )
                                      }
                                    >
                                      <FileText size={13} />
                                      {openedTranscriptId === activity.id
                                        ? "Masquer la transcription"
                                        : "Voir transcription appel"}
                                    </button>
                                    {openedTranscriptId === activity.id && (
                                      <pre className={styles.transcriptPreview}>
                                        {transcript}
                                      </pre>
                                    )}
                                  </>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </section>

          </main>

          <aside className={styles.commentsPanel}>
            <header>
              <span>
                <MessageCircle size={17} />
              </span>
              <div>
                <h3>Commentaires</h3>
                <p>
                  {comments.length} commentaire
                  {comments.length !== 1 ? "s" : ""}
                </p>
              </div>
            </header>

            <div className={styles.commentsList}>
              {commentsLoading ? (
                <div className={styles.commentsState}>
                  <LoaderCircle size={19} className={styles.spin} />
                  <span>Chargement des commentaires…</span>
                </div>
              ) : commentsError ? (
                <div className={styles.commentsState}>
                  <CircleAlert size={19} />
                  <span>Les commentaires ne sont pas disponibles.</span>
                </div>
              ) : comments.length > 0 ? (
                comments.map((item) => (
                  <article key={item.id} className={styles.commentItem}>
                    <span className={styles.commentAvatar}>
                      {getInitials(item.authorName)}
                    </span>
                    <div>
                      <header>
                        <strong>{item.authorName}</strong>
                        <time>{formatDate(item.createdAt)}</time>
                      </header>
                      <p>{item.content}</p>
                    </div>
                  </article>
                ))
              ) : (
                <div className={styles.commentsEmpty}>
                  <MessageCircle size={23} />
                  <strong>Aucun commentaire</strong>
                  <span>
                    Partagez le contexte utile avec les autres commerciaux.
                  </span>
                </div>
              )}
            </div>

            <form className={styles.commentComposer} onSubmit={submitComment}>
              <span className={styles.commentAvatar}>
                {getInitials(currentUserName)}
              </span>
              <div>
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Écrire un commentaire…"
                  rows={3}
                />
                <footer>
                  <span>Visible par toute l’équipe</span>
                  <button
                    type="submit"
                    disabled={!comment.trim() || isCommentPending}
                  >
                    {isCommentPending ? (
                      <LoaderCircle size={14} className={styles.spin} />
                    ) : (
                      <Send size={14} />
                    )}
                    Envoyer
                  </button>
                </footer>
              </div>
            </form>
          </aside>
        </div>
      </section>
    </div>
  );
}
