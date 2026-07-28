import {
  Activity,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Download,
  FileText,
  FilePlus2,
  History,
  LockKeyhole,
  Mail,
  MessageCircle,
  Mic,
  Pin,
  Phone,
  RotateCcw,
  Search,
  Send,
  Star,
  UserRoundCheck,
  UsersRound,
  Zap,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/features/auth/session/useAuth";
import { buildMailComposePath } from "@/features/mail-account/lib/mailRoutes";
import {
  downloadQuoteDocument,
  getQuoteApiErrorMessage,
} from "@/features/quotes/api/quote.api";
import type { QuoteAttachment } from "@/features/quotes/model/quote.types";
import { QuoteCreationDialog } from "@/features/quotes/ui/QuoteCreationDialog";

import { RingoverDialer } from "@/features/calling/RingoverDialer";
import { KanbanColumn } from "./components/KanbanColumn";
import { KanbanSkeleton } from "./components/KanbanSkeleton";
import { MetricCard } from "./components/MetricCard";
import { KANBAN_STAGES } from "./commercialDashboard.constants";

import type { CommercialLead, LeadStage } from "./commercialDashboard.types";
import styles from "./CommercialDashboardPage.module.css";
import { useProject } from "@/app/providers/useProject";
import { useCommercialKanbanLeads } from "./useCommercialKanbanLeads";
import { useUpdateLeadStatus } from "./useUpdateLeadStatus";
import { useAddCommentaire, useCommentaires } from "./useCommentaires";
import { setLeadPriority, type Commentaire } from "./commercialDashboard.api";

const ALL_FILTERS = "all";

type LeadAction = {
  label: string;
  targetStage: LeadStage;
  nextAction: string;
  newStatusLead?: string;
};

const LEAD_ACTIONS: Record<LeadStage, LeadAction[]> = {
  "to-contact": [
    {
      label: "Contact établi",
      targetStage: "quote-preparation",
      nextAction: "Préparer la proposition",
      newStatusLead: "intéressé",
    },
  ],
  // La sortie de cette colonne passe exclusivement par la création du PDF.
  "quote-preparation": [],
  "quote-to-send": [
    {
      label: "Devis envoyé",
      targetStage: "waiting",
      nextAction: "En attente de retour",
      newStatusLead: "en_attente_reponse",
    },
  ],
  "follow-up": [
    {
      label: "Valider la relance",
      targetStage: "waiting",
      nextAction: "En attente de retour",
      newStatusLead: "en_attente_reponse",
    },
  ],
  replied: [
    {
      label: "Préparer un devis",
      targetStage: "quote-preparation",
      nextAction: "Préparer la proposition",
    },
    {
      label: "Attendre une confirmation",
      targetStage: "waiting",
      nextAction: "En attente de confirmation",
    },
  ],
  waiting: [
    {
      label: "Client a répondu",
      targetStage: "replied",
      nextAction: "Traiter la réponse",
      newStatusLead: "a_repondu",
    },
  ],
};

const STAGE_LABELS = Object.fromEntries(
  KANBAN_STAGES.map((stage) => [stage.id, stage.label]),
) as Record<LeadStage, string>;

function formatArrivalDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
  }).format(date);
}

function formatReminderDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date inconnue";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatCommentDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "À l’instant";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function getUserDisplayName(email?: string) {
  if (!email) {
    return "Utilisateur connecté";
  }

  const localPart = email.split("@")[0] ?? "";
  const parts = localPart.split(/[._-]+/).filter(Boolean);

  if (parts.length < 2) {
    return localPart || "Utilisateur connecté";
  }

  return parts
    .slice(0, 2)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function getCommentAuthorName(comment: Commentaire) {
  const account = comment.commercial_accounts;

  if (account) {
    const fullName =
      `${account.first_name ?? ""} ${account.last_name ?? ""}`.trim();
    if (fullName) {
      return fullName;
    }
  }

  if (comment.auteur_type === "lead" || comment.auteur_type === "client") {
    return "Client";
  }

  return "Équipe commerciale";
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function getReminderInputValues(value?: string) {
  const date = value ? new Date(value) : new Date();

  if (!value) {
    date.setDate(date.getDate() + 1);
    date.setHours(9, 0, 0, 0);
  }

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );

  return {
    date: localDate.toISOString().slice(0, 10),
    time: localDate.toISOString().slice(11, 16),
  };
}

export default function CommercialDashboardPage() {
  const { user } = useAuth();
  const { currentProject } = useProject();
  const projectId = currentProject?.id;

  const {
    data: fetchedLeads,
    isLoading: isLeadsLoading,
    isError: isLeadsError,
    refetch: refetchLeads,
  } = useCommercialKanbanLeads(projectId);

  // Copie locale modifiable (actions rapides, drag&drop, commentaires...)
  // resynchronisée à chaque nouveau fetch réussi. On ajuste le state pendant
  // le rendu plutôt que dans un effect, pour éviter un rendu en cascade
  // (voir https://react.dev/learn/you-might-not-need-an-effect).
  const [leads, setLeads] = useState<CommercialLead[]>([]);
  const [syncedFetchedLeads, setSyncedFetchedLeads] = useState<
    CommercialLead[] | undefined
  >(undefined);

  if (fetchedLeads && fetchedLeads !== syncedFetchedLeads) {
    setSyncedFetchedLeads(fetchedLeads);
    setLeads(fetchedLeads);
    console.log(fetchedLeads);
  }

  const [search, setSearch] = useState("");
  const [source, setSource] = useState(ALL_FILTERS);
  const [priority, setPriority] = useState(ALL_FILTERS);
  const [owner, setOwner] = useState(ALL_FILTERS);

  const [selectedLead, setSelectedLead] = useState<CommercialLead | null>(null);
  const [ringoverLead, setRingoverLead] = useState<CommercialLead | null>(null);
  const [quoteLead, setQuoteLead] = useState<CommercialLead | null>(null);
  const [downloadingQuoteId, setDownloadingQuoteId] = useState<string | null>(
    null,
  );
  const [quoteDownloadError, setQuoteDownloadError] = useState<string | null>(
    null,
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderDate, setReminderDate] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [newComment, setNewComment] = useState("");
  const [isModalClosing, setIsModalClosing] = useState(false);
  const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);
  const [justMovedLeadId, setJustMovedLeadId] = useState<string | null>(null);

  const currentUserId = user?.id ?? "local-user";
  const currentUserName = getUserDisplayName(user?.email);

  // const { mutate, isPending } = useUpdateLeadStatus();
  const { mutate } = useUpdateLeadStatus();

  const {
    data: commentairesResponse,
    isLoading: isCommentsLoading,
    isError: isCommentsError,
  } = useCommentaires(selectedLead?.id ?? "");
  const comments = commentairesResponse?.data ?? [];

  const { mutate: addCommentaireMutate, isPending: isAddingComment } =
    useAddCommentaire();

  const metrics = useMemo(
    () => ({
      total: leads.length,
      overdue: leads.filter((lead) => lead.overdue).length,
      dueToday: leads.filter((lead) => lead.dueToday).length,
      noRecentActivity: leads.filter((lead) => lead.noRecentActivity).length,
    }),
    [leads],
  );

  const filteredLeads = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");

    return leads.filter((lead) => {
      const matchesSearch =
        !normalizedSearch ||
        [lead.company, lead.country, lead.source, lead.action].some((value) =>
          value.toLocaleLowerCase("fr").includes(normalizedSearch),
        );

      return (
        matchesSearch &&
        (source === ALL_FILTERS || lead.source === source) &&
        (priority === ALL_FILTERS || lead.isPriority) &&
        (owner === ALL_FILTERS || lead.owner === owner)
      );
    });
  }, [leads, owner, priority, search, source]);

  const activeFilters = [source, priority, owner].filter(
    (value) => value !== ALL_FILTERS,
  ).length;

  const resetFilters = () => {
    setSearch("");
    setSource(ALL_FILTERS);
    setPriority(ALL_FILTERS);
    setOwner(ALL_FILTERS);
  };

  useEffect(() => {
    if (!selectedLead) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedLead(null);
        setHistoryOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedLead]);

  const openLead = (lead: CommercialLead) => {
    const reminderValues = getReminderInputValues(lead.appointmentAt);

    setHistoryOpen(false);
    setReminderOpen(false);
    setReminderDate(reminderValues.date);
    setReminderTime(reminderValues.time);
    setNewComment("");
    setSelectedLead(lead);
  };

  const closeLead = () => {
    if (!selectedLead) return;
    setIsModalClosing(true);
    window.setTimeout(() => {
      setSelectedLead(null);
      setHistoryOpen(false);
      setReminderOpen(false);
      setNewComment("");
      setIsModalClosing(false);
    }, 200);
  };

  useEffect(() => {
    if (!justMovedLeadId) return;
    const timeout = window.setTimeout(() => setJustMovedLeadId(null), 900);
    return () => window.clearTimeout(timeout);
  }, [justMovedLeadId]);

  const updateLead = (leadId: string, updates: Partial<CommercialLead>) => {
    setLeads((currentLeads) =>
      currentLeads.map((lead) =>
        lead.id === leadId ? { ...lead, ...updates } : lead,
      ),
    );
    setSelectedLead((currentLead) =>
      currentLead?.id === leadId ? { ...currentLead, ...updates } : currentLead,
    );
  };

  const performAction = (leadId: string, action: LeadAction) => {
    if (pendingActionKey) return;

    const actionKey = `${action.label}-${action.targetStage}`;
    setPendingActionKey(actionKey);

    updateLead(leadId, {
      stage: action.targetStage,
      action: action.nextAction,
      responseLabel:
        action.targetStage === "replied"
          ? "Réponse reçue à l'instant"
          : undefined,
    });
    if (action.newStatusLead) {
      mutate({ leadId, status: action.newStatusLead });
    }

    window.setTimeout(() => {
      setPendingActionKey(null);
      closeLead();
      setJustMovedLeadId(leadId);
    }, 320);
  };

  const togglePriority = (lead: CommercialLead) => {
    updateLead(lead.id, { isPriority: !lead.isPriority });
    setLeadPriority(lead.id, !lead.isPriority);
  };

  const scheduleReminder = (
    event: FormEvent<HTMLFormElement>,
    leadId: string,
  ) => {
    event.preventDefault();
    const nextReminder = new Date(`${reminderDate}T${reminderTime}`);

    if (Number.isNaN(nextReminder.getTime())) {
      return;
    }

    updateLead(leadId, { appointmentAt: nextReminder.toISOString() });
    setReminderOpen(false);
  };

  const toggleTreatment = (lead: CommercialLead) => {
    if (!lead.treatment) {
      updateLead(lead.id, {
        treatment: {
          userId: currentUserId,
          userName: currentUserName,
          startedAt: new Date().toISOString(),
        },
      });
      return;
    }

    if (lead.treatment.userId === currentUserId) {
      updateLead(lead.id, { treatment: undefined });
    }
  };

  const addComment = (
    event: FormEvent<HTMLFormElement>,
    lead: CommercialLead,
  ) => {
    event.preventDefault();
    const content = newComment.trim();

    if (!content || isAddingComment) {
      return;
    }

    addCommentaireMutate(
      { leadId: lead.id, contenu: content },
      {
        onSuccess: () => setNewComment(""),
      },
    );
  };

  const downloadQuote = async (lead: CommercialLead) => {
    if (!lead.quote || downloadingQuoteId) return;
    setDownloadingQuoteId(lead.quote.id);
    setQuoteDownloadError(null);

    try {
      await downloadQuoteDocument(lead.quote);
    } catch (error) {
      setQuoteDownloadError(
        getQuoteApiErrorMessage(
          error,
          "Le fichier du devis n’a pas pu être téléchargé.",
        ),
      );
    } finally {
      setDownloadingQuoteId(null);
    }
  };

  const quoteCreated = (quote: QuoteAttachment) => {
    if (!quoteLead) return;

    updateLead(quoteLead.id, {
      stage: "quote-to-send",
      action: "Envoyer le devis",
      quote,
    });
    setQuoteLead(null);
    setSelectedLead(null);
    setJustMovedLeadId(quoteLead.id);
    refetchLeads();
  };

  return (
    <section className={styles.page}>
      <div className={styles.metricsGrid}>
        <MetricCard
          label="À traiter"
          value={metrics.total}
          caption="Leads à prendre en charge"
          icon={UsersRound}
          tone="blue"
        />
        <MetricCard
          label="En retard"
          value={metrics.overdue}
          caption="Actions dépassées"
          icon={Clock3}
          tone="amber"
        />
        <MetricCard
          label="Aujourd'hui"
          value={metrics.dueToday}
          caption="Actions prévues aujourd'hui"
          icon={CalendarDays}
          tone="cyan"
        />
        <MetricCard
          label="Sans activité"
          value={metrics.noRecentActivity}
          caption="Leads sans activité récente"
          icon={Activity}
          tone="teal"
        />
      </div>

      <section className={styles.toolbar} aria-label="Filtres des leads">
        <label className={styles.searchBox}>
          <Search size={17} aria-hidden="true" />
          <span className={styles.srOnly}>Rechercher un lead</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un lead..."
          />
        </label>

        <button
          type="button"
          className={styles.resetButton}
          onClick={resetFilters}
          disabled={!search && activeFilters === 0}
        >
          <RotateCcw size={15} />
          Réinitialiser
        </button>
      </section>

      <div className={styles.boardMeta} aria-live="polite">
        <span>
          {isLeadsLoading
            ? "Chargement des opportunités…"
            : `${filteredLeads.length} opportunités affichées`}
        </span>
        <span className={styles.dragHint}>
          Ouvrez une carte pour effectuer une action
        </span>
      </div>

      {quoteDownloadError && (
        <div className={styles.boardMeta} role="alert">
          {quoteDownloadError}
        </div>
      )}

      {isLeadsLoading && (
        <div className={styles.boardScroll}>
          <KanbanSkeleton />
        </div>
      )}

      {isLeadsError && !isLeadsLoading && (
        <div className={styles.boardMeta}>
          Impossible de charger les leads.{" "}
          <button type="button" onClick={() => refetchLeads()}>
            Réessayer
          </button>
        </div>
      )}

      {!isLeadsLoading && !isLeadsError && (
        <div className={styles.boardScroll}>
          <div className={styles.kanbanBoard}>
            {KANBAN_STAGES.map((stage) => (
              <KanbanColumn
                key={stage.id}
                stage={stage}
                leads={filteredLeads.filter((lead) => lead.stage === stage.id)}
                onOpenLead={openLead}
                onCallLead={setRingoverLead}
                onCreateQuote={setQuoteLead}
                onDownloadQuote={downloadQuote}
                downloadingQuoteId={downloadingQuoteId}
                justMovedLeadId={justMovedLeadId}
              />
            ))}
          </div>
        </div>
      )}

      {ringoverLead && (
        <RingoverDialer
          contactName={ringoverLead.company}
          phone={ringoverLead.phone}
          onClose={() => setRingoverLead(null)}
        />
      )}

      {quoteLead && projectId && (
        <QuoteCreationDialog
          projectId={projectId}
          lead={{
            id: quoteLead.id,
            name: quoteLead.company,
            email: quoteLead.email,
          }}
          onClose={() => setQuoteLead(null)}
          onCreated={quoteCreated}
        />
      )}

      {selectedLead && (
        <>
          <button
            className={`${styles.modalBackdrop} ${
              isModalClosing ? styles.modalBackdropClosing : ""
            }`}
            type="button"
            aria-label="Fermer la fiche lead"
            onClick={closeLead}
          />
          <section
            className={`${styles.leadModal} ${
              isModalClosing ? styles.leadModalClosing : ""
            }`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="lead-modal-title"
          >
            <header className={styles.modalHeader}>
              <div className={styles.modalHeading}>
                <div className={styles.modalTitleRow}>
                  <h2 id="lead-modal-title">{selectedLead.company}</h2>
                  <span className={styles.stageBadge}>
                    {STAGE_LABELS[selectedLead.stage]}
                  </span>
                </div>
                <div className={styles.modalMeta}>
                  <span>
                    <CalendarDays size={14} aria-hidden="true" />
                    Arrivé le {formatArrivalDate(selectedLead.createdAt)}
                  </span>
                  <span>
                    <Zap size={14} aria-hidden="true" />
                    Source : {selectedLead.source}
                  </span>
                </div>
              </div>
              <div className={styles.modalHeaderActions}>
                <button
                  type="button"
                  className={`${styles.treatmentButton} ${
                    selectedLead.treatment
                      ? selectedLead.treatment.userId === currentUserId
                        ? styles.treatmentButtonMine
                        : styles.treatmentButtonLocked
                      : ""
                  }`}
                  aria-pressed={
                    selectedLead.treatment?.userId === currentUserId
                  }
                  disabled={
                    Boolean(selectedLead.treatment) &&
                    selectedLead.treatment?.userId !== currentUserId
                  }
                  title={
                    selectedLead.treatment &&
                    selectedLead.treatment.userId !== currentUserId
                      ? `Cette fiche est traitée par ${selectedLead.treatment.userName}`
                      : selectedLead.treatment
                        ? "Cliquer pour libérer la fiche"
                        : "Indiquer que vous traitez cette fiche"
                  }
                  onClick={() => toggleTreatment(selectedLead)}
                >
                  {selectedLead.treatment &&
                  selectedLead.treatment.userId !== currentUserId ? (
                    <LockKeyhole size={16} aria-hidden="true" />
                  ) : (
                    <UserRoundCheck size={16} aria-hidden="true" />
                  )}
                  <span>
                    {selectedLead.treatment
                      ? selectedLead.treatment.userId === currentUserId
                        ? "En traitement par vous"
                        : `Traité par ${selectedLead.treatment.userName}`
                      : "Prendre en charge"}
                  </span>
                </button>
                <button
                  type="button"
                  className={`${styles.priorityToggle} ${
                    selectedLead.isPriority ? styles.priorityToggleActive : ""
                  }`}
                  aria-pressed={selectedLead.isPriority}
                  onClick={() => togglePriority(selectedLead)}
                >
                  <Star
                    size={15}
                    fill={selectedLead.isPriority ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                  {selectedLead.isPriority
                    ? "En priorité"
                    : "Marquer en priorité"}
                </button>
                <button
                  className={styles.modalClose}
                  type="button"
                  onClick={closeLead}
                  aria-label="Fermer"
                >
                  <X size={18} />
                </button>
              </div>
            </header>

            <div className={styles.modalBody}>
              <div className={styles.modalMain}>
                <section
                  className={`${styles.modalSection} ${styles.descriptionSection}`}
                >
                  <div className={styles.sectionTitle}>
                    <FileText size={17} aria-hidden="true" />
                    <div>
                      <span className={styles.importantLabel}>
                        Information clé
                      </span>
                      <h3>Description du besoin</h3>
                    </div>
                  </div>
                  <p className={styles.leadDescription}>
                    {selectedLead.description}
                  </p>
                </section>

                <div
                  className={`${styles.modalSection} ${styles.quickInfoGrid}`}
                >
                  <section className={styles.modalScoreCard}>
                    <div>
                      <span>Score</span>
                      <small>Potentiel commercial</small>
                    </div>
                    <div className={styles.modalScoreVisual}>
                      <span
                        className={`${styles.scoreRing} ${styles.modalScoreRing}`}
                        style={
                          {
                            "--lead-score": `${selectedLead.score * 3.6}deg`,
                          } as CSSProperties
                        }
                        aria-label={`Score ${selectedLead.score} sur 100`}
                      >
                        <strong>{selectedLead.score}</strong>
                      </span>
                      <small>/100</small>
                    </div>
                  </section>

                  <section className={styles.reminderCard}>
                    <button
                      type="button"
                      className={`${styles.reminderLauncher} ${
                        selectedLead.appointmentAt
                          ? styles.reminderLauncherActive
                          : ""
                      }`}
                      aria-expanded={reminderOpen}
                      onClick={() => {
                        const reminderValues = getReminderInputValues(
                          selectedLead.appointmentAt,
                        );
                        setReminderDate(reminderValues.date);
                        setReminderTime(reminderValues.time);
                        setReminderOpen((value) => !value);
                      }}
                    >
                      <span className={styles.reminderPin}>
                        <Pin
                          size={17}
                          fill={
                            selectedLead.appointmentAt ? "currentColor" : "none"
                          }
                          aria-hidden="true"
                        />
                      </span>
                      <span>
                        <strong>
                          {selectedLead.appointmentAt
                            ? "Rappel épinglé"
                            : "Créer un rappel"}
                        </strong>
                        <small>
                          {selectedLead.appointmentAt
                            ? formatReminderDate(selectedLead.appointmentAt)
                            : "Choisir une date et une heure"}
                        </small>
                      </span>
                      <ChevronDown
                        size={17}
                        className={reminderOpen ? styles.chevronOpen : ""}
                        aria-hidden="true"
                      />
                    </button>

                    {reminderOpen && (
                      <form
                        className={styles.reminderForm}
                        onSubmit={(event) =>
                          scheduleReminder(event, selectedLead.id)
                        }
                      >
                        <div className={styles.reminderFields}>
                          <label>
                            <span>Date</span>
                            <input
                              type="date"
                              value={reminderDate}
                              min={new Date().toISOString().slice(0, 10)}
                              required
                              onChange={(event) =>
                                setReminderDate(event.target.value)
                              }
                            />
                          </label>
                          <label>
                            <span>Heure</span>
                            <input
                              type="time"
                              value={reminderTime}
                              required
                              onChange={(event) =>
                                setReminderTime(event.target.value)
                              }
                            />
                          </label>
                        </div>
                        <div className={styles.reminderFormActions}>
                          {selectedLead.appointmentAt && (
                            <button
                              type="button"
                              className={styles.reminderRemove}
                              onClick={() => {
                                updateLead(selectedLead.id, {
                                  appointmentAt: undefined,
                                });
                                setReminderOpen(false);
                              }}
                            >
                              Retirer
                            </button>
                          )}
                          <button type="submit" className={styles.reminderSave}>
                            <Check size={15} aria-hidden="true" />
                            Enregistrer
                          </button>
                        </div>
                      </form>
                    )}
                  </section>

                  <section className={styles.contactCard}>
                    <h3>Coordonnées</h3>
                    <div className={styles.contactRow}>
                      <button
                        type="button"
                        aria-label={`Appeler ${selectedLead.company} avec Ringover`}
                        title={selectedLead.phone}
                        onClick={() => setRingoverLead(selectedLead)}
                      >
                        <Phone size={16} aria-hidden="true" />
                        <span>
                          <small>Numéro</small>
                          <strong>{selectedLead.phone}</strong>
                        </span>
                      </button>
                      <Link
                        to={buildMailComposePath({
                          to: selectedLead.email,
                          name: selectedLead.company,
                          leadId: selectedLead.id,
                        })}
                        title={selectedLead.email}
                      >
                        <Mail size={16} aria-hidden="true" />
                        <span>
                          <small>E-mail</small>
                          <strong>{selectedLead.email}</strong>
                        </span>
                      </Link>
                    </div>
                  </section>

                  {selectedLead.treatment && (
                    <section
                      className={`${styles.treatmentNotice} ${
                        selectedLead.treatment.userId === currentUserId
                          ? styles.treatmentNoticeMine
                          : ""
                      }`}
                    >
                      {selectedLead.treatment.userId === currentUserId ? (
                        <UserRoundCheck size={18} aria-hidden="true" />
                      ) : (
                        <LockKeyhole size={18} aria-hidden="true" />
                      )}
                      <div>
                        <strong>
                          {selectedLead.treatment.userId === currentUserId
                            ? "Vous traitez cette fiche"
                            : `Traitée par ${selectedLead.treatment.userName}`}
                        </strong>
                        <small>
                          Depuis{" "}
                          {formatCommentDate(selectedLead.treatment.startedAt)}
                        </small>
                      </div>
                    </section>
                  )}
                </div>
              </div>

              <aside className={styles.modalAside}>
                <section
                  className={`${styles.modalSection} ${styles.commentsSection}`}
                  aria-labelledby="lead-comments-title"
                >
                  <div className={styles.commentsHeader}>
                    <div className={styles.sectionTitle}>
                      <MessageCircle size={17} aria-hidden="true" />
                      <h3 id="lead-comments-title">Commentaires et activité</h3>
                    </div>
                    <span>
                      {isCommentsLoading
                        ? "…"
                        : `${comments.length} échange${comments.length > 1 ? "s" : ""}`}
                    </span>
                  </div>

                  <form
                    className={styles.commentComposer}
                    onSubmit={(event) => addComment(event, selectedLead)}
                  >
                    <input
                      id="lead-comment"
                      type="text"
                      value={newComment}
                      maxLength={500}
                      placeholder="Écrivez un commentaire…"
                      disabled={isAddingComment}
                      onChange={(event) => setNewComment(event.target.value)}
                    />
                    <button
                      type="submit"
                      disabled={!newComment.trim() || isAddingComment}
                      aria-label="Publier le commentaire"
                    >
                      <Send size={15} aria-hidden="true" />
                    </button>
                  </form>

                  <div className={styles.commentsList} aria-live="polite">
                    {isCommentsLoading ? (
                      <div className={styles.emptyComments}>
                        <MessageCircle size={20} aria-hidden="true" />
                        <p>Chargement des commentaires…</p>
                      </div>
                    ) : isCommentsError ? (
                      <div className={styles.emptyComments}>
                        <MessageCircle size={20} aria-hidden="true" />
                        <p>Impossible de charger les commentaires.</p>
                      </div>
                    ) : comments.length > 0 ? (
                      comments.map((comment) => {
                        const authorName = getCommentAuthorName(comment);

                        return (
                          <div key={comment.id} className={styles.commentItem}>
                            <span
                              className={styles.commentAvatar}
                              aria-hidden="true"
                            >
                              {getInitials(authorName)}
                            </span>
                            <div>
                              <p>
                                <strong>{authorName}</strong>{" "}
                                {comment.contenu ?? ""}
                              </p>
                              <time dateTime={comment.created_at}>
                                {formatCommentDate(comment.created_at)}
                              </time>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className={styles.emptyComments}>
                        <MessageCircle size={20} aria-hidden="true" />
                        <p>Aucun commentaire pour le moment.</p>
                        <span>
                          Partagez une information utile avec toute l’équipe.
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              </aside>
            </div>

            <section className={styles.historySection}>
              <button
                className={styles.historyToggle}
                type="button"
                aria-expanded={historyOpen}
                onClick={() => setHistoryOpen((value) => !value)}
              >
                <span>
                  <History size={17} aria-hidden="true" />
                  <span>
                    <strong>Historique</strong>
                    <small>Interactions et activité du lead</small>
                  </span>
                </span>
                {historyOpen ? (
                  <ChevronUp size={17} aria-hidden="true" />
                ) : (
                  <ChevronDown size={17} aria-hidden="true" />
                )}
              </button>

              {historyOpen && (
                <div className={styles.historyList}>
                  <div>
                    <CalendarDays size={16} aria-hidden="true" />
                    <span>
                      <strong>Lead ajouté</strong>
                      <small>{formatArrivalDate(selectedLead.createdAt)}</small>
                    </span>
                  </div>
                  {selectedLead.callCount > 0 && (
                    <div>
                      <Phone size={16} aria-hidden="true" />
                      <span>
                        <strong>
                          {selectedLead.callCount} appel
                          {selectedLead.callCount > 1 ? "s" : ""}
                        </strong>
                        <small>Historique téléphonique disponible</small>
                      </span>
                    </div>
                  )}
                  {selectedLead.messageCount > 0 && (
                    <div>
                      <Mail size={16} aria-hidden="true" />
                      <span>
                        <strong>
                          {selectedLead.messageCount} message
                          {selectedLead.messageCount > 1 ? "s" : ""}
                        </strong>
                        <small>Échanges enregistrés</small>
                      </span>
                    </div>
                  )}
                  {selectedLead.appointmentAt && (
                    <div>
                      <Bell size={16} aria-hidden="true" />
                      <span>
                        <strong>Rappel planifié</strong>
                        <small>
                          {formatReminderDate(selectedLead.appointmentAt)}
                        </small>
                      </span>
                    </div>
                  )}
                  {selectedLead.quote && (
                    <div>
                      <FileText size={16} aria-hidden="true" />
                      <span>
                        <strong>Devis {selectedLead.quote.number}</strong>
                        <button
                          type="button"
                          className={styles.historyDownload}
                          disabled={
                            downloadingQuoteId === selectedLead.quote.id
                          }
                          onClick={() => downloadQuote(selectedLead)}
                        >
                          <Download size={12} />
                          Télécharger le PDF
                        </button>
                      </span>
                    </div>
                  )}
                  {selectedLead.hasCallSummary && (
                    <div>
                      <FileText size={16} aria-hidden="true" />
                      <span>
                        <strong>Résumé d’appel disponible</strong>
                        <small>Compte-rendu ajouté à la fiche</small>
                      </span>
                    </div>
                  )}
                  {selectedLead.hasCallRecording && (
                    <div>
                      <Mic size={16} aria-hidden="true" />
                      <span>
                        <strong>Enregistrement disponible</strong>
                        <small>Audio ajouté à l’historique</small>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </section>

            <footer
              className={styles.modalActionBar}
              aria-labelledby="lead-actions-title"
            >
              <div className={styles.actionBarHeading}>
                <span className={styles.actionStep}>Dernière étape</span>
                <strong id="lead-actions-title">Finaliser cette action</strong>
                <small>
                  {selectedLead.treatment &&
                  selectedLead.treatment.userId !== currentUserId
                    ? `Seul ${selectedLead.treatment.userName} peut faire avancer cette fiche.`
                    : "Choisissez le résultat pour faire avancer la fiche."}
                </small>
              </div>
              <div className={styles.availableActions}>
                {selectedLead.stage === "quote-preparation" &&
                  !selectedLead.quote && (
                    <button
                      type="button"
                      disabled={
                        Boolean(selectedLead.treatment) &&
                        selectedLead.treatment?.userId !== currentUserId
                      }
                      onClick={() => setQuoteLead(selectedLead)}
                    >
                      <span>
                        <strong>Créer le devis</strong>
                        <small>Générer le PDF depuis le modèle du projet</small>
                      </span>
                      <FilePlus2 size={16} aria-hidden="true" />
                    </button>
                  )}
                {LEAD_ACTIONS[selectedLead.stage].map((action) => {
                  const actionKey = `${action.label}-${action.targetStage}`;
                  const isPendingAction = pendingActionKey === actionKey;

                  return (
                    <button
                      key={actionKey}
                      type="button"
                      className={`${styles.actionButton} ${
                        isPendingAction ? styles.actionButtonConfirmed : ""
                      }`}
                      disabled={
                        Boolean(selectedLead.treatment) &&
                        selectedLead.treatment?.userId !== currentUserId
                      }
                      onClick={() => performAction(selectedLead.id, action)}
                    >
                      <span>
                        <strong>
                          {isPendingAction ? "Déplacement…" : action.label}
                        </strong>
                        <small>
                          Vers « {STAGE_LABELS[action.targetStage]} »
                        </small>
                      </span>
                      {isPendingAction ? (
                        <Check size={16} aria-hidden="true" />
                      ) : selectedLead.treatment &&
                        selectedLead.treatment.userId !== currentUserId ? (
                        <LockKeyhole size={16} aria-hidden="true" />
                      ) : (
                        <ArrowRight size={16} aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </footer>
          </section>
        </>
      )}
    </section>
  );
}
