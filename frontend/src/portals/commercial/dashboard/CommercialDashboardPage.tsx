import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useProject } from "@/app/providers/useProject";
import { BrowserCallRecorder } from "@/features/calling/BrowserCallRecorder";
import { attachCallRecording } from "@/features/calling/callRecording.api";
import { useAuth } from "@/features/auth/session/useAuth";
import { createAppointment } from "@/features/appointments/api/appointment.api";
import type { Appointment } from "@/features/appointments/model/appointment.types";
import { buildMailComposePath } from "@/features/mail-account/lib/mailRoutes";
import {
  getMailApiErrorMessage,
  sendMail,
} from "@/features/mail-account/api/mailAccount.api";
import {
  useMailAccounts,
} from "@/features/mail-account/api/mailAccount.queries";
import {
  downloadQuoteDocument,
  getQuoteApiErrorMessage,
  getCommercialQuotePublicLink,
  recordQuotePayment,
} from "@/features/quotes/api/quote.api";
import type { QuotePaymentSummary } from "@/features/quotes/model/quote.types";
import type { QuoteAttachment } from "@/features/quotes/model/quote.types";
import { queryKeys } from "@/shared/api/queryKeys";
import { ActionCard } from "./components/ActionCard";
import type { QuickActionResult } from "./components/QuickActionDialog";
import {
  ACTION_BUCKETS,
  ACTION_FILTERS,
  PIPELINE_STAGES,
} from "./commercialDashboard.constants";
import { buildCommercialActions } from "./commercialActionEngine";
import {
  createPipelineFallbackAction,
  formatLeadReceivedAge,
} from "./commercialActionPresentation";
import {
  CommercialLeadAction,
  cloneCommercialActionWithKind,
  getCommercialLeadActionDefinition,
  getCommercialLeadActionTreatmentPolicy,
  getAvailableCommercialLeadActions,
  resolveCommercialLeadActionByPrimaryKind,
  resolveCommercialLeadAction,
  supportsCommercialLeadAction,
  type CommercialLeadActionDefinition,
} from "./commercialActionRegistry";
import { executeCommercialLeadAction } from "./commercialActionExecutor";
import {
  buildFollowUpTaskBadges,
  buildSystemBadges,
} from "./commercialBadgeEngine";
import {
  acquireLeadTreatment,
  heartbeatLeadTreatment,
  recordCallOutcome,
  recordReminder,
  releaseLeadTreatment,
  setLeadPriority,
} from "./commercialDashboard.api";
import { mergeLeadInteractions } from "./commercialInteractionModel";
import {
  canApplyCommercialKanbanTransition,
  type CommercialTransitionPayload,
} from "./commercialKanbanTransitions";
import type {
  ActionBucket,
  ActionCategory,
  CommercialAction,
  CommercialLead,
  LeadBadge,
  LeadComment,
  LeadInteraction,
  LeadStatus,
} from "./commercialDashboard.types";
import { useAddCommentaire, useLeadInteractions } from "./useLeadInteractions";
import { useFollowUps } from "@/features/follow-ups/api/follow-ups.queries";
import { getLeadFollowUpSummary } from "@/features/follow-ups/model/follow-up.utils";
import { useCommercialKanbanLeads } from "./useCommercialKanbanLeads";
import { useUpdateLeadStatus } from "./useUpdateLeadStatus";
import {
  useKanbanRealtime,
  type KanbanRealtimeEvent,
} from "./useKanbanRealtime";
import styles from "./CommercialActionsPage.module.css";

const LeadDetailsDialog = lazy(() =>
  import("./components/LeadDetailsDialog").then((module) => ({
    default: module.LeadDetailsDialog,
  })),
);
const QuickActionDialog = lazy(() =>
  import("./components/QuickActionDialog").then((module) => ({
    default: module.QuickActionDialog,
  })),
);
const QuoteCreationDialog = lazy(() =>
  import("@/features/quotes/ui/QuoteCreationDialog").then((module) => ({
    default: module.QuoteCreationDialog,
  })),
);
const FakeSoftphone = lazy(() =>
  import("@/features/calling/FakeSoftphone").then((module) => ({
    default: module.FakeSoftphone,
  })),
);

type DashboardView = "actions" | "pipeline";
type ActionFilter = "all" | ActionCategory;
type BucketFilter = "all" | ActionBucket;
type LeadDetailsInitialSection = "history" | null;

type ActionTreatmentLease = {
  leadId: string;
  actionId: CommercialLeadAction;
};

type ActionDialogState = {
  lead: CommercialLead;
  action: CommercialAction;
  sourceRect?: DOMRect;
  recordingSessionId?: string;
  recordedDurationSeconds?: number;
  treatmentLease?: ActionTreatmentLease;
};

type BadgeStore = {
  definitions: LeadBadge[];
  assignments: Record<string, string[]>;
};

type TransitionCue = {
  id: string;
  leadId: string;
  leadName: string;
  fromRect: DOMRect;
  fromStatus: LeadStatus;
  targetStatus: LeadStatus;
  targetLabel: string;
};

type TransitionOverlayProps = {
  cue: TransitionCue;
  targetRect: DOMRect | null;
  onDone: () => void;
};

function TransitionOverlay({
  cue,
  targetRect,
  onDone,
}: TransitionOverlayProps) {
  const ghostWidth = Math.min(Math.max(cue.fromRect.width, 220), 300);
  const left = cue.fromRect.left + cue.fromRect.width / 2 - ghostWidth / 2;
  const top = cue.fromRect.top;
  const targetLeft = targetRect
    ? targetRect.left + targetRect.width / 2 - ghostWidth / 2
    : left;
  const targetTop = targetRect ? targetRect.top + 76 : top;
  const middleLeft = (left + targetLeft) / 2;
  const middleTop = Math.min(top, targetTop) - 92;

  return (
    <div
      className={styles.transitionOverlay}
      aria-hidden="true"
      style={
        {
          ["--from-x" as string]: `${left}px`,
          ["--from-y" as string]: `${top}px`,
          ["--to-x" as string]: `${targetLeft}px`,
          ["--to-y" as string]: `${targetTop}px`,
          ["--mid-x" as string]: `${middleLeft}px`,
          ["--mid-y" as string]: `${middleTop}px`,
          ["--ghost-width" as string]: `${ghostWidth}px`,
        } as CSSProperties
      }
    >
      <div
        className={styles.transitionJourney}
        data-ready={targetRect ? "true" : "false"}
        key={`${cue.id}-${targetRect ? "flight" : "lift"}`}
        onAnimationEnd={(event) => {
          if (targetRect && event.target === event.currentTarget) {
            onDone();
          }
        }}
      >
        <div className={styles.transitionGhostCard}>
          <span className={styles.transitionGhostIcon}>
            {targetRect ? <ArrowRight size={17} /> : <CheckCircle2 size={17} />}
          </span>
          <span className={styles.transitionGhostCopy}>
            <small>
              {targetRect ? "Déplacement en cours" : "Action confirmée"}
            </small>
            <strong>{cue.leadName}</strong>
            <em>{cue.targetLabel}</em>
          </span>
        </div>
        {targetRect && <span className={styles.transitionTrail} />}
      </div>
    </div>
  );
}

const BADGE_STORAGE_KEY = "monetiq-flow-commercial-badges";

function loadBadgeStore(): BadgeStore {
  try {
    const value = window.localStorage.getItem(BADGE_STORAGE_KEY);
    if (!value) return { definitions: [], assignments: {} };
    const parsed = JSON.parse(value) as Partial<BadgeStore>;
    return {
      definitions: Array.isArray(parsed.definitions) ? parsed.definitions : [],
      assignments: parsed.assignments ?? {},
    };
  } catch {
    return { definitions: [], assignments: {} };
  }
}

function getUserDisplayName(email?: string): string {
  if (!email) return "Commercial";
  return email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function mapComment(interaction: LeadInteraction): LeadComment {
  return {
    id: interaction.id,
    authorId: interaction.authorId ?? interaction.authorType,
    authorName:
      interaction.authorName ||
      (interaction.authorType === "lead" || interaction.authorType === "client"
        ? "Client"
        : "Équipe commerciale"),
    content: interaction.content ?? "",
    createdAt: interaction.createdAt,
  };
}

function matchesSearch(lead: CommercialLead, search: string): boolean {
  const value = search.trim().toLocaleLowerCase("fr");
  if (!value) return true;

  return [
    lead.company,
    lead.email,
    lead.phone,
    lead.source,
    lead.description,
    ...Object.values(lead.customFields).map(String),
  ].some((field) => field.toLocaleLowerCase("fr").includes(value));
}

export default function CommercialDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentProject } = useProject();
  const { user } = useAuth();
  const followUpsQuery = useFollowUps(currentProject?.id);
  const projectId = currentProject?.id;
  const currentUserId = user?.id ?? "local-commercial";
  const currentUserName = getUserDisplayName(user?.email);
  const statusMutation = useUpdateLeadStatus();
  const addCommentMutation = useAddCommentaire();
  const mailAccountsQuery = useMailAccounts(currentProject?.id);
  const {
    data: fetchedLeads,
    isLoading,
    isError,
    refetch,
  } = useCommercialKanbanLeads(projectId);

  const [overrides, setOverrides] = useState<
    Record<string, Partial<CommercialLead>>
  >({});
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState<ActionFilter>("all");
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>("all");
  const [priorityOnly, setPriorityOnly] = useState(false);
  const [dialog, setDialog] = useState<ActionDialogState | null>(null);
  const [callAction, setCallAction] =
    useState<ActionDialogState | null>(null);
  const [quoteLead, setQuoteLead] = useState<CommercialLead | null>(null);
  const [quoteTreatmentLease, setQuoteTreatmentLease] =
    useState<ActionTreatmentLease | null>(null);
  const [transitionCue, setTransitionCue] = useState<TransitionCue | null>(
    null,
  );
  const [transitionTargetRect, setTransitionTargetRect] =
    useState<DOMRect | null>(null);
  const [pendingLeadId, setPendingLeadId] = useState<string | null>(null);
  const [confirmedLeadId, setConfirmedLeadId] = useState<string | null>(null);
  const [arrivalLeadId, setArrivalLeadId] = useState<string | null>(null);
  const [promotedLeadIds, setPromotedLeadIds] = useState<string[]>([]);
  const [relativeTimeNow, setRelativeTimeNow] = useState(() => Date.now());
  const [detailsLeadId, setDetailsLeadId] = useState<string | null>(() =>
    searchParams.get("lead"),
  );
  const [detailsInitialSection, setDetailsInitialSection] =
    useState<LeadDetailsInitialSection>(null);
  const [badgeStore, setBadgeStore] = useState<BadgeStore>(loadBadgeStore);
  const [localComments, setLocalComments] = useState<
    Record<string, LeadComment[]>
  >({});
  const [isExecuting, setIsExecuting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [downloadingQuoteId, setDownloadingQuoteId] = useState<string | null>(
    null,
  );
  const [publicLinkLoadingId, setPublicLinkLoadingId] = useState<string | null>(
    null,
  );
  const publicLinkRequests = useRef(new Set<string>());
  const pipelineColumnRefs = useRef<
    Partial<Record<string, HTMLDivElement | null>>
  >({});
  const interactionsQuery = useLeadInteractions(detailsLeadId ?? "");
  const realtimeStatus = useKanbanRealtime(
    projectId,
    (event: KanbanRealtimeEvent) => {
      setOverrides((current) => {
        const leadOverride = current[event.leadId];
        if (!leadOverride || !("treatment" in leadOverride)) return current;
        const nextLeadOverride = { ...leadOverride };
        delete nextLeadOverride.treatment;
        const next = { ...current };
        if (Object.keys(nextLeadOverride).length > 0) {
          next[event.leadId] = nextLeadOverride;
        } else {
          delete next[event.leadId];
        }
        return next;
      });
      if (
        event.previousStatus &&
        event.nextStatus &&
        event.previousStatus !== event.nextStatus
      ) {
        setPromotedLeadIds((current) => [
          event.leadId,
          ...current.filter((leadId) => leadId !== event.leadId),
        ]);
        setArrivalLeadId(event.leadId);
      }
    },
  );

  useEffect(() => {
    const interval = window.setInterval(
      () => setRelativeTimeNow(Date.now()),
      60_000,
    );
    return () => window.clearInterval(interval);
  }, []);

  const requestedView = searchParams.get("view");
  const view: DashboardView =
    requestedView === "pipeline" ? "pipeline" : "actions";
  const leads = useMemo(
    () =>
      fetchedLeads.map((lead) => ({
        ...lead,
        ...overrides[lead.id],
      })),
    [fetchedLeads, overrides],
  );
  const followUpTasks = useMemo(
    () => followUpsQuery.data ?? [],
    [followUpsQuery.data],
  );
  const actions = useMemo(
    () => buildCommercialActions(leads, followUpTasks),
    [followUpTasks, leads],
  );
  const treatmentHeartbeatLeadIds = useMemo(() => {
    const leadIds = new Set(
      leads
        .filter(
          (lead) =>
            lead.treatment?.userId === currentUserId &&
            lead.treatment.mode === "manual",
        )
        .map((lead) => lead.id),
    );
    if (dialog?.treatmentLease) leadIds.add(dialog.treatmentLease.leadId);
    if (callAction?.treatmentLease) {
      leadIds.add(callAction.treatmentLease.leadId);
    }
    if (quoteTreatmentLease) leadIds.add(quoteTreatmentLease.leadId);
    return Array.from(leadIds);
  }, [
    callAction,
    currentUserId,
    dialog,
    leads,
    quoteTreatmentLease,
  ]);
  const leadById = useMemo(
    () => new Map(leads.map((lead) => [lead.id, lead])),
    [leads],
  );
  const actionByLeadId = useMemo(
    () => new Map(actions.map((action) => [action.leadId, action])),
    [actions],
  );
  const detailsLeadBase = detailsLeadId
    ? leadById.get(detailsLeadId)
    : undefined;
  const detailsLead = useMemo(
    () =>
      detailsLeadBase && interactionsQuery.data
        ? mergeLeadInteractions(
            detailsLeadBase,
            interactionsQuery.data.interactions,
          )
        : detailsLeadBase,
    [detailsLeadBase, interactionsQuery.data],
  );
  const detailsAction = useMemo(() => {
    if (!detailsLead) return undefined;

    const action = actionByLeadId.get(detailsLead.id);
    if (action) return action;

    return detailsLead.leadStatus === "acquis" ||
      detailsLead.leadStatus === "perdu"
      ? createPipelineFallbackAction(detailsLead)
      : undefined;
  }, [actionByLeadId, detailsLead]);
  const apiComments = useMemo(
    () =>
      (interactionsQuery.data?.interactions ?? [])
        .filter((interaction) => interaction.type === "commentaire")
        .map(mapComment),
    [interactionsQuery.data],
  );
  const detailsComments = useMemo(() => {
    if (!detailsLeadId) return [];
    const allComments = [
      ...(detailsLead?.comments ?? []),
      ...apiComments,
      ...(localComments[detailsLeadId] ?? []),
    ];
    return Array.from(
      new Map(allComments.map((comment) => [comment.id, comment])).values(),
    ).sort(
      (left, right) =>
        new Date(left.createdAt).getTime() -
        new Date(right.createdAt).getTime(),
    );
  }, [apiComments, detailsLead?.comments, detailsLeadId, localComments]);

  const updateLocalLead = (
    leadId: string,
    updates: Partial<CommercialLead>,
  ) => {
    setOverrides((current) => ({
      ...current,
      [leadId]: { ...current[leadId], ...updates },
    }));
  };

  useEffect(() => {
    const quote = detailsLead?.quote;
    if (
      !detailsLead ||
      !quote ||
      quote.publicUrl ||
      publicLinkRequests.current.has(quote.id)
    ) {
      return;
    }

    publicLinkRequests.current.add(quote.id);
    setPublicLinkLoadingId(quote.id);
    void getCommercialQuotePublicLink(quote.id)
      .then(({ publicUrl }) => {
        updateLocalLead(detailsLead.id, {
          quote: { ...quote, publicUrl },
        });
      })
      .catch(() => {
        publicLinkRequests.current.delete(quote.id);
        setToast("Le lien public du devis n’a pas pu être chargé.");
      })
      .finally(() => setPublicLinkLoadingId(null));
  }, [detailsLead]);

  const detailsAvailableActions = useMemo(() => {
    if (!detailsLead) return [];
    if (
      detailsLead.leadStatus === "acquis" ||
      detailsLead.leadStatus === "perdu"
    ) {
      return [];
    }

    return getAvailableCommercialLeadActions(detailsLead);
  }, [detailsLead]);

  const filteredActions = useMemo(
    () =>
      actions.filter((action) => {
        const lead = leadById.get(action.leadId);
        if (!lead) return false;
        return (
          matchesSearch(lead, search) &&
          (actionFilter === "all" || action.category === actionFilter) &&
          (bucketFilter === "all" || action.bucket === bucketFilter) &&
          (!priorityOnly || lead.isPriority)
        );
      }),
    [actionFilter, actions, bucketFilter, leadById, priorityOnly, search],
  );

  const filteredPipelineLeads = useMemo(
    () =>
      leads.filter(
        (lead) =>
          matchesSearch(lead, search) && (!priorityOnly || lead.isPriority),
      ),
    [leads, priorityOnly, search],
  );
  const summary = useMemo(
    () => ({
      overdue: actions.filter((action) => action.bucket === "overdue").length,
      calls: actions.filter((action) => action.category === "call").length,
      quotes: actions.filter((action) => action.category === "quote").length,
      followUps: actions.filter((action) => action.category === "follow-up")
        .length,
      responses: actions.filter((action) => action.category === "response")
        .length,
    }),
    [actions],
  );

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    window.localStorage.setItem(BADGE_STORAGE_KEY, JSON.stringify(badgeStore));
  }, [badgeStore]);

  useEffect(() => {
    if (treatmentHeartbeatLeadIds.length === 0) return;

    const renewLocks = async () => {
      const results = await Promise.allSettled(
        treatmentHeartbeatLeadIds.map((leadId) =>
          heartbeatLeadTreatment(leadId),
        ),
      );
      if (results.some((result) => result.status === "rejected")) {
        void refetch();
      }
    };
    const interval = window.setInterval(() => void renewLocks(), 30_000);
    return () => window.clearInterval(interval);
  }, [refetch, treatmentHeartbeatLeadIds]);

  useEffect(() => {
    if (!transitionCue) return;

    const target = pipelineColumnRefs.current[transitionCue.targetStatus];
    if (!target) return;

    target.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
    target
      .querySelector<HTMLElement>("[data-pipeline-column-body]")
      ?.scrollTo({ top: 0, behavior: "smooth" });
    const timer = window.setTimeout(() => {
      setTransitionTargetRect(target.getBoundingClientRect());
    }, 320);

    return () => window.clearTimeout(timer);
  }, [transitionCue, view]);

  useEffect(() => {
    if (!arrivalLeadId) return;
    const timer = window.setTimeout(() => setArrivalLeadId(null), 1500);
    return () => window.clearTimeout(timer);
  }, [arrivalLeadId]);

  const changeView = (nextView: DashboardView) => {
    const next = new URLSearchParams(searchParams);
    if (nextView === "actions") next.delete("view");
    else next.set("view", nextView);
    setSearchParams(next, { replace: true });
  };

  const selectSummaryFilter = (
    category: ActionFilter,
    bucket: BucketFilter = "all",
  ) => {
    setActionFilter(category);
    setBucketFilter(bucket);
    changeView("actions");
  };

  const openLeadDetails = (
    lead: CommercialLead,
    initialSection: LeadDetailsInitialSection = null,
  ) => {
    setDetailsInitialSection(initialSection);
    setDetailsLeadId(lead.id);
  };

  const closeLeadDetails = () => {
    setDetailsLeadId(null);
    setDetailsInitialSection(null);
  };

  const openDialog = (
    lead: CommercialLead,
    action: CommercialAction,
    sourceRect?: DOMRect,
    treatmentLease?: ActionTreatmentLease,
  ) => {
    setActionError(null);
    setDialog({ lead, action, sourceRect, treatmentLease });
  };

  const openCall = (
    lead: CommercialLead,
    action: CommercialAction,
    sourceRect?: DOMRect,
    treatmentLease?: ActionTreatmentLease,
  ) => {
    if (!lead.phone) {
      openDialog(
        lead,
        cloneCommercialActionWithKind(action, "fix-phone", "Corriger"),
      );
      return;
    }
    setCallAction({
      lead,
      action: cloneCommercialActionWithKind(
        action,
        "call",
        "Enregistrer le résultat",
      ),
      sourceRect,
      treatmentLease,
    });
  };

  const toggleTreatment = async (lead: CommercialLead) => {
    if (lead.treatment && lead.treatment.userId !== currentUserId) {
      setToast(
        `${lead.company} est déjà en traitement par ${lead.treatment.userName}.`,
      );
      return;
    }

    try {
      const releasing = lead.treatment?.userId === currentUserId;
      const result = releasing
        ? await releaseLeadTreatment(lead.id)
        : await acquireLeadTreatment(lead.id, "manual");
      updateLocalLead(lead.id, {
        treatment: result.treatment ?? undefined,
        ...(result.version ? { version: result.version } : {}),
      });
      setToast(
        releasing
          ? `${lead.company} est de nouveau disponible pour l’équipe.`
          : `Traitement de ${lead.company} démarré par vous.`,
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Le verrou de traitement n’a pas pu être modifié.";
      setToast(message);
      void refetch();
    }
  };

  const beginActionTreatment = async (
    lead: CommercialLead,
    actionId: CommercialLeadAction,
  ): Promise<ActionTreatmentLease | undefined> => {
    const policy = getCommercialLeadActionTreatmentPolicy(actionId);
    if (policy === "none" || lead.id.startsWith("qa-")) return undefined;
    if (lead.treatment) {
      if (lead.treatment.userId !== currentUserId) {
        throw new Error(
          `${lead.treatment.userName} traite actuellement ce lead.`,
        );
      }
      if (lead.treatment.mode === "manual" && policy === "action") {
        return undefined;
      }
    }
    const result = await acquireLeadTreatment(
      lead.id,
      policy === "manual" ? "manual" : "action",
      policy === "action" ? actionId : undefined,
    );
    if (!result.treatment) {
      throw new Error("Le verrou de traitement n’a pas été obtenu.");
    }
    updateLocalLead(lead.id, {
      treatment: result.treatment,
      ...(result.version ? { version: result.version } : {}),
    });
    return result.treatment.mode === "action"
      ? { leadId: lead.id, actionId }
      : undefined;
  };

  const releaseActionTreatment = async (
    treatmentLease?: ActionTreatmentLease | null,
  ) => {
    if (!treatmentLease) return;
    try {
      const result = await releaseLeadTreatment(treatmentLease.leadId, {
        mode: "action",
        actionId: treatmentLease.actionId,
      });
      updateLocalLead(treatmentLease.leadId, {
        treatment: result.treatment ?? undefined,
        ...(result.version ? { version: result.version } : {}),
      });
    } catch {
      void refetch();
    }
  };

  const getLeadCardRect = (leadId: string): DOMRect | undefined =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-lead-card-id]"))
      .find((card) => card.dataset.leadCardId === leadId)
      ?.getBoundingClientRect();

  const updateStatus = async (
    lead: CommercialLead,
    status: LeadStatus,
    simulate: boolean,
    sourceRect?: DOMRect,
    payload?: CommercialTransitionPayload,
  ) => {
    if (lead.leadStatus === status) return;

    const transitionRect =
      sourceRect ??
      getLeadCardRect(lead.id) ??
      new DOMRect(
        window.innerWidth / 2 - 140,
        window.innerHeight / 2 - 45,
        280,
        90,
      );
    const targetLabel =
      PIPELINE_STAGES.find((stage) => stage.status === status)?.label ?? status;

    setPendingLeadId(lead.id);
    setActionError(null);

    try {
      if (!simulate) {
        await statusMutation.mutateAsync({
          leadId: lead.id,
          currentStatus: lead.leadStatus,
          status,
          commercialId: currentUserId,
          quoteId: lead.quote?.id,
          payload,
        });
      }

      setTransitionTargetRect(null);
      setConfirmedLeadId(lead.id);
      setTransitionCue({
        id: `${lead.id}-${Date.now()}`,
        leadId: lead.id,
        leadName: lead.company,
        fromRect: transitionRect,
        fromStatus: lead.leadStatus,
        targetStatus: status,
        targetLabel,
      });

      await new Promise((resolve) => window.setTimeout(resolve, 360));
      setPromotedLeadIds((current) => [
        lead.id,
        ...current.filter((leadId) => leadId !== lead.id),
      ]);
      updateLocalLead(lead.id, {
        leadStatus: status,
        ...(status === "a_recontacter" ? {} : { reminderAt: undefined }),
      });
      changeView("pipeline");

      if (!simulate) {
        void refetch().then((refreshedLeads) => {
          const persistedLead = refreshedLeads.find(
            (item) => item.id === lead.id,
          );
          if (persistedLead?.leadStatus !== status) return;

          setOverrides((current) => {
            const leadOverride = current[lead.id];
            if (!leadOverride || leadOverride.leadStatus !== status) {
              return current;
            }

            const remainingOverride = { ...leadOverride };
            delete remainingOverride.leadStatus;
            const next = { ...current };
            if (Object.keys(remainingOverride).length > 0) {
              next[lead.id] = remainingOverride;
            } else {
              delete next[lead.id];
            }
            return next;
          });
        });
      }
    } catch (error) {
      setPendingLeadId(null);
      setConfirmedLeadId(null);
      setTransitionCue(null);
      setTransitionTargetRect(null);
      throw error;
    }
  };

  const prepareQuoteCreation = async (
    lead: CommercialLead,
    sourceRect?: DOMRect,
    treatmentLease?: ActionTreatmentLease,
  ) => {
    if (lead.leadStatus === "devis_a_envoyer") {
      setQuoteTreatmentLease(treatmentLease ?? null);
      setQuoteLead(lead);
      return;
    }

    if (
      !canApplyCommercialKanbanTransition(lead.leadStatus, "devis_a_envoyer")
    ) {
      throw new Error(
        `Un devis ne peut pas être créé depuis la colonne ${lead.leadStatus}.`,
      );
    }

    const simulate =
      lead.id.startsWith("qa-") ||
      import.meta.env.VITE_ENABLE_COMMERCIAL_MOCKS === "true";
    await updateStatus(lead, "devis_a_envoyer", simulate, sourceRect, {
      quoteId: lead.quote?.id,
    });
    await new Promise((resolve) => window.setTimeout(resolve, 1280));
    setQuoteTreatmentLease(treatmentLease ?? null);
    setQuoteLead({ ...lead, leadStatus: "devis_a_envoyer" });
  };

  const handlePrimary = async (
    lead: CommercialLead,
    action: CommercialAction,
    sourceRect?: DOMRect,
  ) => {
    const registryActionId = resolveCommercialLeadActionByPrimaryKind(
      action.primaryKind,
    );

    if (
      registryActionId === CommercialLeadAction.ViewHistory ||
      registryActionId === CommercialLeadAction.QuoteTracking
    ) {
      openLeadDetails(lead, "history");
      return;
    }

    if (
      registryActionId === CommercialLeadAction.ValidateFollowUp &&
      action.followUpId
    ) {
      navigate(`/commercial/automations?followUpId=${action.followUpId}`);
      return;
    }

    if (registryActionId) {
      const isTakeLeadAction = action.primaryKind === "take-lead";
      const requiresMailAccount =
        registryActionId === CommercialLeadAction.SendQuote ||
        registryActionId === CommercialLeadAction.ValidateFollowUp;

      let treatmentLease: ActionTreatmentLease | undefined;
      try {
        if (requiresMailAccount) {
          const { data: mailAccounts } = await mailAccountsQuery.refetch();
          const usage = registryActionId === CommercialLeadAction.SendQuote
            ? "quotes"
            : "follow_ups";
          const assignedId = mailAccounts?.assignments[usage];
          const assignedAccount = mailAccounts?.accounts.find(
            (account) => account.id === assignedId,
          );
          if (!assignedAccount?.connected) {
            const message =
              assignedAccount?.status === "reconnect_required"
                ? "La connexion Gmail a expiré. Reconnectez Google dans les paramètres e-mail."
                : `Attribuez un compte Gmail à ${usage === "quotes" ? "l’envoi des devis" : "l’envoi des relances"} dans les paramètres.`;
            setActionError(message);
            setToast(message);
            return;
          }
        }

        treatmentLease =
          registryActionId === CommercialLeadAction.MarkLost
            ? undefined
            : await beginActionTreatment(lead, registryActionId);
        let leaseTransferred = false;
        closeLeadDetails();

        await executeCommercialLeadAction(registryActionId, {
          lead,
          action,
          openCall: (nextLead, nextAction) => {
            leaseTransferred = true;
            openCall(nextLead, nextAction, sourceRect, treatmentLease);
          },
          openDialog: (nextLead, nextAction) => {
            leaseTransferred = true;
            openDialog(nextLead, nextAction, sourceRect, treatmentLease);
          },
          openMessage: (nextLead) => {
            leaseTransferred = true;
            openLeadMessage(nextLead, treatmentLease);
          },
          openQuoteCreation: (nextLead) => {
            leaseTransferred = true;
            return prepareQuoteCreation(
              nextLead,
              sourceRect,
              treatmentLease,
            );
          },
          openQuoteEdition: (nextLead) => {
            leaseTransferred = true;
            openQuoteEdition(nextLead, treatmentLease);
          },
          downloadQuote: downloadLeadQuote,
          updateStatus: (nextLead, nextStatus, simulate) =>
            updateStatus(nextLead, nextStatus, simulate, sourceRect),
          openDetails: (value) => openLeadDetails(value),
          showToast: setToast,
        });
        if (!leaseTransferred) {
          await releaseActionTreatment(treatmentLease);
        }
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "La prise en charge n’a pas pu être enregistrée.";
        setActionError(message);
        setToast(
          isTakeLeadAction
            ? "Échec de la prise en charge. La carte reste dans Nouveau."
            : message,
        );
        void releaseActionTreatment(treatmentLease);
        void refetch();
      }
      return;
    }

    openDialog(lead, action, sourceRect);
  };

  const completeQuickAction = async (result: QuickActionResult) => {
    if (!dialog) return;
    const { lead, sourceRect } = dialog;
    let completionTreatmentLease = dialog.treatmentLease;
    const qaSimulation =
      lead.id.startsWith("qa-") ||
      import.meta.env.VITE_ENABLE_COMMERCIAL_MOCKS === "true";
    const simulateState = result.mockOnly || qaSimulation;
    const targetStatus =
      result.status && result.status !== lead.leadStatus
        ? result.status
        : undefined;
    let emailSent = false;
    let persistedAppointment: Appointment | undefined;
    let paymentSummary: QuotePaymentSummary | undefined;
    const callDuration = dialog.recordedDurationSeconds ?? 0;

    setIsExecuting(true);
    setActionError(null);

    try {
      if (
        dialog.action.primaryKind === "mark-lost" &&
        !completionTreatmentLease
      ) {
        completionTreatmentLease = await beginActionTreatment(
          lead,
          CommercialLeadAction.MarkLost,
        );
      }

      if (result.appointment && !qaSimulation) {
        persistedAppointment = await createAppointment(result.appointment);
        void queryClient.invalidateQueries({
          queryKey: queryKeys.appointments.all(result.appointment.projectId),
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.interactions.byLead(lead.id),
        });
      }

      if (result.email && !qaSimulation) {
        await sendMail({
          usage: result.email.usage,
          projectId: currentProject?.id,
          to: result.email.to,
          subject: result.email.subject,
          body: result.email.body,
          htmlBody: result.email.htmlBody,
          qualifiedLeadId: lead.id,
          attachments: result.email.attachments,
        });
        emailSent = true;
      }

      if (
        result.reminderAt &&
        !targetStatus &&
        !qaSimulation &&
        !result.mockOnly
      ) {
        await recordReminder({
          leadId: lead.id,
          plannedAt: result.reminderAt,
          content: result.transitionPayload?.noteRappel,
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.interactions.byLead(lead.id),
        });
      }

      if (result.payment && lead.quote && !qaSimulation) {
        paymentSummary = await recordQuotePayment(lead.quote.id, result.payment);
        void queryClient.invalidateQueries({
          queryKey: queryKeys.interactions.byLead(lead.id),
        });
      }

      if (targetStatus) {
        if (result.transitionPayload?.dureeAppel !== undefined) {
          result.transitionPayload.dureeAppel = callDuration;
        }
        await updateStatus(
          lead,
          targetStatus,
          simulateState,
          sourceRect,
          result.transitionPayload,
        );
        if (dialog.recordingSessionId) {
          await attachCallRecording(dialog.recordingSessionId);
        }
      } else if (result.call && !qaSimulation && !result.mockOnly) {
        const interaction = await recordCallOutcome({
          leadId: lead.id,
          outcome: result.call.outcome,
          content: result.call.content,
          durationSeconds: callDuration,
          recontactDate: result.call.recontactDate,
        });
        if (dialog.recordingSessionId) {
          await attachCallRecording(dialog.recordingSessionId, interaction.id);
        }
      }

      const optimisticInteractions: LeadInteraction[] = [];
      const interactionCreatedAt = new Date().toISOString();
      const persistedCallOutcome =
        result.call?.outcome ?? result.transitionPayload?.statutCommunication;
      const persistedCallContent =
        result.call?.content ?? result.transitionPayload?.noteAppel;

      if (persistedCallOutcome) {
        optimisticInteractions.push({
          id: `optimistic-call-${interactionCreatedAt}`,
          type: "appel",
          authorType: "commercial",
          content: persistedCallContent,
          durationSeconds: callDuration,
          communicationStatus: persistedCallOutcome,
          createdAt: interactionCreatedAt,
        });
      }

      if (result.reminderAt) {
        optimisticInteractions.push({
          id: `optimistic-reminder-${interactionCreatedAt}`,
          type: "rappel",
          authorType: "commercial",
          content: result.transitionPayload?.noteRappel,
          plannedAt: result.reminderAt,
          createdAt: interactionCreatedAt,
        });
      }

      if (result.appointmentAt && result.appointmentType) {
        optimisticInteractions.push({
          id: `optimistic-appointment-${interactionCreatedAt}`,
          appointmentId: persistedAppointment?.id,
          type: result.appointmentType,
          authorType: "commercial",
          content: result.appointment?.description,
          plannedAt: result.appointmentAt,
          communicationStatus: "planifié",
          createdAt: interactionCreatedAt,
        });
      }


      if (paymentSummary && result.payment) {
        optimisticInteractions.push({
          id: `optimistic-payment-${interactionCreatedAt}`,
          type: "paiement",
          authorType: "commercial",
          quoteId: lead.quote?.id,
          content: `Paiement de ${new Intl.NumberFormat("fr-FR", {
            style: "currency",
            currency: paymentSummary.currency,
          }).format(result.payment.amount)} enregistré`,
          createdAt: interactionCreatedAt,
        });
      }

      updateLocalLead(lead.id, {
        ...(targetStatus ? { leadStatus: targetStatus } : {}),
        ...(result.appointmentAt
          ? { appointmentAt: result.appointmentAt }
          : {}),
        ...(targetStatus && targetStatus !== "a_recontacter"
          ? { reminderAt: undefined }
          : result.reminderAt &&
              (targetStatus ?? lead.leadStatus) === "a_recontacter"
            ? { reminderAt: result.reminderAt }
            : {}),
        ...(optimisticInteractions.length > 0
          ? {
              interactions: [...optimisticInteractions, ...lead.interactions],
            }
          : {}),
        ...(result.phone ? { phone: result.phone } : {}),
        ...(paymentSummary && lead.quote
          ? {
              quote: {
                ...lead.quote,
                paidAmount: paymentSummary.paidAmount,
                paymentStatus: paymentSummary.status,
                status:
                  paymentSummary.status === "paid" ? "payé" : lead.quote.status,
                lastPaymentAt:
                  paymentSummary.payments[0]?.paidAt ?? lead.quote.lastPaymentAt,
              },
            }
          : {}),
        ...(result.appointmentType
          ? {
              customFields: {
                ...lead.customFields,
                appointment_type: result.appointmentType,
                type_rdv: result.appointmentType,
                prochaine_action: result.appointmentType,
              },
            }
          : {}),
        ...(result.call
          ? {
              customFields: {
                ...lead.customFields,
                ...(result.appointmentType
                  ? {
                      appointment_type: result.appointmentType,
                      type_rdv: result.appointmentType,
                    }
                  : {}),
                statut_communication: result.call.outcome,
              },
            }
          : {}),
      });
      await releaseActionTreatment(completionTreatmentLease);
      setDialog(null);
      setToast(
        persistedAppointment?.syncStatus === "error"
          ? `Rendez-vous enregistré dans Monetiq Flow. Google Calendar n’a pas pu être synchronisé.`
          : result.toast,
      );
      if (result.openQuoteAfter) {
        await new Promise((resolve) => window.setTimeout(resolve, 1280));
        const quoteReadyLead = { ...lead, leadStatus: "devis_a_envoyer" as const };
        try {
          const quoteLease = await beginActionTreatment(
            quoteReadyLead,
            CommercialLeadAction.CreateQuote,
          );
          setQuoteTreatmentLease(quoteLease ?? null);
          setQuoteLead(quoteReadyLead);
        } catch (error) {
          setToast(
            getMailApiErrorMessage(
              error,
              "Le devis ne peut pas être ouvert pour le moment.",
            ),
          );
        }
      }
      if (!qaSimulation && !targetStatus) {
        await refetch();
        if (persistedAppointment) {
          setOverrides((current) => {
            const leadOverride = current[lead.id];
            if (!leadOverride) return current;
            const remainingOverride = { ...leadOverride };
            delete remainingOverride.interactions;
            delete remainingOverride.appointmentAt;
            delete remainingOverride.customFields;
            const next = { ...current };
            if (Object.keys(remainingOverride).length > 0) {
              next[lead.id] = remainingOverride;
            } else {
              delete next[lead.id];
            }
            return next;
          });
        }
      }
    } catch (error) {
      if (dialog.action.primaryKind === "mark-lost") {
        void releaseActionTreatment(completionTreatmentLease);
      }
      const message = result.payment
        ? getQuoteApiErrorMessage(
            error,
            "Le paiement n’a pas pu être enregistré.",
          )
        : getMailApiErrorMessage(error, "L’action n’a pas pu être finalisée.");
      if (result.email) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.mailAccount.current,
        });
      }
      setActionError(
        emailSent && targetStatus
          ? `Le devis a bien été envoyé, mais son déplacement a échoué : ${message}`
          : message,
      );
    } finally {
      setIsExecuting(false);
    }
  };

  const downloadQuote = async (quote: QuoteAttachment) => {
    if (downloadingQuoteId) return;
    setDownloadingQuoteId(quote.id);
    try {
      await downloadQuoteDocument(quote);
      setToast(`Téléchargement de ${quote.fileName} lancé.`);
    } catch {
      setToast("Le document du devis n’est pas disponible.");
    } finally {
      setDownloadingQuoteId(null);
    }
  };

  const openLeadMessage = (
    lead: CommercialLead,
    treatmentLease?: ActionTreatmentLease,
  ) => {
    const treatmentMode = treatmentLease
      ? "action"
      : lead.treatment?.userId === currentUserId &&
          lead.treatment.mode === "manual"
        ? "manual"
        : undefined;
    navigate(
      buildMailComposePath({
        to: lead.email,
        name: lead.company,
        leadId: lead.id,
        treatmentMode,
        treatmentAction: treatmentLease?.actionId,
      }),
    );
  };

  const openQuoteEdition = (
    lead: CommercialLead,
    treatmentLease?: ActionTreatmentLease,
  ) => {
    if (lead.quote) {
      const params = new URLSearchParams();
      const treatmentMode = treatmentLease
        ? "action"
        : lead.treatment?.userId === currentUserId &&
            lead.treatment.mode === "manual"
          ? "manual"
          : undefined;
      if (treatmentMode) {
        params.set("leadId", lead.id);
        params.set("treatmentMode", treatmentMode);
      }
      if (treatmentLease) {
        params.set("treatmentAction", treatmentLease.actionId);
      }
      const query = params.toString();
      navigate(`/commercial/devis/${lead.quote.id}${query ? `?${query}` : ""}`);
      return;
    }
    setQuoteTreatmentLease(treatmentLease ?? null);
    setQuoteLead(lead);
  };

  const downloadLeadQuote = async (lead: CommercialLead) => {
    if (!lead.quote) {
      setToast("Aucun devis actif n’est disponible pour ce lead.");
      return;
    }
    await downloadQuote(lead.quote);
  };

  const runLeadAction = async (
    lead: CommercialLead,
    action: CommercialAction,
    actionDefinition: CommercialLeadActionDefinition,
  ) => {
    if (!supportsCommercialLeadAction(actionDefinition.id, lead)) {
      setToast("Cette action n’est pas disponible dans l’état actuel du dossier.");
      return;
    }

    if (
      actionDefinition.id === CommercialLeadAction.ViewHistory ||
      actionDefinition.id === CommercialLeadAction.QuoteTracking
    ) {
      openLeadDetails(lead, "history");
      return;
    }

    const sourceRect = getLeadCardRect(lead.id);
    let treatmentLease: ActionTreatmentLease | undefined;
    const closesDetailsForActiveAction =
      detailsLeadId === lead.id &&
      (actionDefinition.id === CommercialLeadAction.Call ||
        actionDefinition.id === CommercialLeadAction.SendMessage);
    let detailsClosed = false;

    try {
      treatmentLease =
        actionDefinition.id === CommercialLeadAction.MarkLost
          ? undefined
          : await beginActionTreatment(lead, actionDefinition.id);
      if (closesDetailsForActiveAction) {
        closeLeadDetails();
        detailsClosed = true;
      }
      let leaseTransferred = false;
      await executeCommercialLeadAction(actionDefinition.id, {
        lead,
        action,
        openCall: (nextLead, nextAction) => {
          leaseTransferred = true;
          openCall(nextLead, nextAction, sourceRect, treatmentLease);
        },
        openDialog: (nextLead, nextAction) => {
          leaseTransferred = true;
          openDialog(nextLead, nextAction, sourceRect, treatmentLease);
        },
        openMessage: (nextLead) => {
          leaseTransferred = true;
          openLeadMessage(nextLead, treatmentLease);
        },
        openQuoteCreation: (nextLead) => {
          leaseTransferred = true;
          return prepareQuoteCreation(nextLead, sourceRect, treatmentLease);
        },
        openQuoteEdition: (nextLead) => {
          leaseTransferred = true;
          openQuoteEdition(nextLead, treatmentLease);
        },
        downloadQuote: downloadLeadQuote,
        updateStatus: (nextLead, nextStatus, simulate) =>
          updateStatus(nextLead, nextStatus, simulate, sourceRect),
        openDetails: (value) => openLeadDetails(value),
        showToast: setToast,
      });
      if (!leaseTransferred) {
        await releaseActionTreatment(treatmentLease);
      }
    } catch (error) {
      if (detailsClosed) {
        openLeadDetails(lead);
      }
      void releaseActionTreatment(treatmentLease);
      setToast(
        getMailApiErrorMessage(error, "L’action n’a pas pu être exécutée."),
      );
      void refetch();
    }
  };

  const handleSecondary = async (
    lead: CommercialLead,
    action: CommercialAction,
    label: string,
  ) => {
    const actionId = resolveCommercialLeadAction(label);
    if (actionId) {
      if (!supportsCommercialLeadAction(actionId, lead)) {
        setToast("Cette action n’est pas disponible dans l’état actuel du dossier.");
        return;
      }
      await runLeadAction(lead, action, {
        ...getCommercialLeadActionDefinition(actionId),
      });
      return;
    }

    setToast(`${label} : action préparée côté frontend.`);
  };

  const quoteCreated = async (quote: QuoteAttachment) => {
    if (!quoteLead) return;
    updateLocalLead(quoteLead.id, {
      quote,
      leadStatus: "devis_a_envoyer",
    });
    await releaseActionTreatment(quoteTreatmentLease);
    setQuoteTreatmentLease(null);
    setQuoteLead(null);
    setToast(
      quote.publicUrl
        ? `Le devis ${quote.number} est prêt. Lien public : ${quote.publicUrl}`
        : `Le devis ${quote.number} est prêt à être complété.`,
    );
    refetch();
  };

  const togglePriority = async (lead: CommercialLead) => {
    const nextPriority = !lead.isPriority;
    updateLocalLead(lead.id, { isPriority: nextPriority });
    if (!lead.id.startsWith("qa-")) {
      try {
        await setLeadPriority(lead.id, nextPriority);
      } catch {
        updateLocalLead(lead.id, { isPriority: !nextPriority });
        setToast("La priorité n’a pas pu être enregistrée.");
      }
    }
  };

  const toggleCustomBadge = (leadId: string, badgeId: string) => {
    setBadgeStore((current) => {
      const assigned = current.assignments[leadId] ?? [];
      const nextAssigned = assigned.includes(badgeId)
        ? assigned.filter((id) => id !== badgeId)
        : [...assigned, badgeId];
      return {
        ...current,
        assignments: {
          ...current.assignments,
          [leadId]: nextAssigned,
        },
      };
    });
  };

  const createCustomBadge = (leadId: string, label: string, color: string) => {
    const badge: LeadBadge = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      color,
      source: "custom",
      description: "Badge personnalisé créé par un utilisateur.",
    };
    setBadgeStore((current) => ({
      definitions: [...current.definitions, badge],
      assignments: {
        ...current.assignments,
        [leadId]: [...(current.assignments[leadId] ?? []), badge.id],
      },
    }));
    setToast(`Badge « ${label} » créé et ajouté à la carte.`);
  };

  const addLeadComment = (lead: CommercialLead, content: string) => {
    const localComment: LeadComment = {
      id: `local-comment-${Date.now()}`,
      authorId: currentUserId,
      authorName: currentUserName,
      content,
      createdAt: new Date().toISOString(),
    };
    const simulate =
      lead.id.startsWith("qa-") ||
      import.meta.env.VITE_ENABLE_COMMERCIAL_MOCKS === "true";

    if (simulate) {
      setLocalComments((current) => ({
        ...current,
        [lead.id]: [...(current[lead.id] ?? []), localComment],
      }));
      updateLocalLead(lead.id, {
        comments: [...lead.comments, localComment],
      });
      return;
    }

    addCommentMutation.mutate(
      { leadId: lead.id, contenu: content },
      {
        onError: () => {
          setToast("Le commentaire n’a pas pu être ajouté.");
        },
      },
    );
  };

  const resetFilters = () => {
    setSearch("");
    setActionFilter("all");
    setBucketFilter("all");
    setPriorityOnly(false);
  };

  const realtimeLabel =
    realtimeStatus === "connected"
      ? "Temps réel actif"
      : realtimeStatus === "connecting"
        ? "Connexion temps réel…"
        : realtimeStatus === "reconnecting"
          ? "Reconnexion temps réel…"
          : "Temps réel indisponible";

  return (
    <section className={styles.page}>
      <div className={styles.viewBar}>
        <div
          className={styles.viewTabs}
          role="tablist"
          aria-label="Vue commerciale"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "actions"}
            className={view === "actions" ? styles.viewTabActive : ""}
            onClick={() => changeView("actions")}
          >
            <ListChecks size={16} />
            Mes actions
            <span>{actions.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "pipeline"}
            className={view === "pipeline" ? styles.viewTabActive : ""}
            onClick={() => changeView("pipeline")}
          >
            <LayoutDashboard size={16} />
            Pipeline commercial
            <span>{leads.length}</span>
          </button>
        </div>
        <div className={styles.viewContext}>
          <span className={styles.liveDot} data-status={realtimeStatus} />
          <span>{realtimeLabel}</span>
          <strong>{currentProject?.name ?? "Projet actif"}</strong>
        </div>
      </div>

      {view === "actions" && (
        <section className={styles.summaryGrid} aria-label="Résumé des actions">
          <button
            type="button"
            data-tone="danger"
            data-active={bucketFilter === "overdue"}
            onClick={() => selectSummaryFilter("all", "overdue")}
          >
            <span className={styles.summaryIcon}>
              <Clock3 size={18} />
            </span>
            <span>
              <strong>{summary.overdue}</strong>
              <small>En retard</small>
            </span>
            <ArrowRight size={15} />
          </button>
          <button
            type="button"
            data-tone="info"
            data-active={actionFilter === "call"}
            onClick={() => selectSummaryFilter("call")}
          >
            <span className={styles.summaryIcon}>
              <Phone size={18} />
            </span>
            <span>
              <strong>{summary.calls}</strong>
              <small>Appels à effectuer</small>
            </span>
            <ArrowRight size={15} />
          </button>
          <button
            type="button"
            data-tone="warning"
            data-active={actionFilter === "quote"}
            onClick={() => selectSummaryFilter("quote")}
          >
            <span className={styles.summaryIcon}>
              <FileText size={18} />
            </span>
            <span>
              <strong>{summary.quotes}</strong>
              <small>Devis à traiter</small>
            </span>
            <ArrowRight size={15} />
          </button>
          <button
            type="button"
            data-tone="warning"
            data-active={actionFilter === "follow-up"}
            onClick={() => selectSummaryFilter("follow-up")}
          >
            <span className={styles.summaryIcon}>
              <RefreshCw size={18} />
            </span>
            <span>
              <strong>{summary.followUps}</strong>
              <small>Relances à valider</small>
            </span>
            <ArrowRight size={15} />
          </button>
          <button
            type="button"
            data-tone="success"
            data-active={actionFilter === "response"}
            onClick={() => selectSummaryFilter("response")}
          >
            <span className={styles.summaryIcon}>
              <Mail size={18} />
            </span>
            <span>
              <strong>{summary.responses}</strong>
              <small>Réponses clients</small>
            </span>
            <ArrowRight size={15} />
          </button>
        </section>
      )}

      <section className={styles.toolbar}>
        <label className={styles.searchField}>
          <Search size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un lead, un e-mail, un projet…"
          />
          {search && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => setSearch("")}
            >
              <X size={14} />
            </button>
          )}
        </label>

        {view === "actions" && (
          <div className={styles.filterScroller}>
            {ACTION_FILTERS.map((filter) => {
              const count =
                filter.id === "all"
                  ? actions.length
                  : actions.filter((action) => action.category === filter.id)
                      .length;
              return (
                <button
                  key={filter.id}
                  type="button"
                  className={
                    actionFilter === filter.id ? styles.filterActive : ""
                  }
                  onClick={() => {
                    setActionFilter(filter.id);
                    setBucketFilter("all");
                  }}
                >
                  {filter.label}
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className={`${styles.priorityFilter} ${
            priorityOnly ? styles.priorityFilterActive : ""
          }`}
          onClick={() => setPriorityOnly((value) => !value)}
        >
          <Star size={14} fill={priorityOnly ? "currentColor" : "none"} />
          Prioritaires
        </button>

        <button
          type="button"
          className={styles.refreshButton}
          aria-label="Actualiser les données"
          onClick={refetch}
        >
          <RotateCcw size={15} />
        </button>
      </section>

      {(search ||
        actionFilter !== "all" ||
        bucketFilter !== "all" ||
        priorityOnly) && (
        <div className={styles.activeFilterLine}>
          <SlidersHorizontal size={13} />
          <span>
            {view === "actions"
              ? `${filteredActions.length} action${filteredActions.length > 1 ? "s" : ""}`
              : `${filteredPipelineLeads.length} lead${filteredPipelineLeads.length > 1 ? "s" : ""}`}
          </span>
          {bucketFilter !== "all" && (
            <button type="button" onClick={() => setBucketFilter("all")}>
              {ACTION_BUCKETS.find((bucket) => bucket.id === bucketFilter)
                ?.label ?? bucketFilter}
              <X size={11} />
            </button>
          )}
          <button type="button" onClick={resetFilters}>
            Réinitialiser
          </button>
        </div>
      )}

      {isLoading ? (
        <div className={styles.loadingState}>
          <LoaderCircle size={24} />
          <strong>Organisation de vos actions commerciales…</strong>
          <span>Les priorités et échéances sont en cours de calcul.</span>
        </div>
      ) : isError ? (
        <div className={styles.errorState}>
          <CircleAlert size={24} />
          <div>
            <strong>Impossible de charger les leads</strong>
            <span>Vérifiez la connexion, puis réessayez.</span>
          </div>
          <button type="button" onClick={refetch}>
            Réessayer
          </button>
        </div>
      ) : view === "actions" ? (
        <div className={styles.actionsBoard}>
          {ACTION_BUCKETS.map((bucket) => {
            const bucketActions = filteredActions.filter(
              (action) => action.bucket === bucket.id,
            );
            return (
              <section
                key={bucket.id}
                className={styles.actionColumn}
                data-bucket={bucket.id}
              >
                <header className={styles.actionColumnHeader}>
                  <span className={styles.columnMarker}>
                    {bucket.id === "overdue" ? (
                      <AlertTriangle size={14} />
                    ) : bucket.id === "now" ? (
                      <Sparkles size={14} />
                    ) : (
                      <CalendarDays size={14} />
                    )}
                  </span>
                  <div>
                    <h2>{bucket.label}</h2>
                    <p>{bucket.caption}</p>
                  </div>
                  <span className={styles.columnCount}>
                    {bucketActions.length}
                  </span>
                </header>
                <div className={styles.actionColumnBody}>
                  {bucketActions.length > 0 ? (
                    bucketActions.map((action) => {
                      const lead = leadById.get(action.leadId);
                      if (!lead) return null;
                      const assignedIds = badgeStore.assignments[lead.id] ?? [];
                      const badges = [
                        ...buildSystemBadges(lead),
                        ...buildFollowUpTaskBadges(lead, followUpTasks),
                        ...badgeStore.definitions.filter((badge) =>
                          assignedIds.includes(badge.id),
                        ),
                      ];
                      return (
                        <ActionCard
                          key={action.id}
                          action={action}
                          lead={lead}
                          badges={badges}
                          currentUserId={currentUserId}
                          isPrimaryPending={pendingLeadId === lead.id}
                          isPrimaryConfirmed={confirmedLeadId === lead.id}
                          isArriving={arrivalLeadId === lead.id}
                          onPrimary={handlePrimary}
                          onOpenDetails={(value) => openLeadDetails(value)}
                          onSecondary={handleSecondary}
                        />
                      );
                    })
                  ) : (
                    <div className={styles.emptyColumn}>
                      <CheckCircle2 size={18} />
                      <strong>Tout est à jour</strong>
                      <span>Aucune action pour ces filtres.</span>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className={styles.pipelineBoard}>
          {PIPELINE_STAGES.map((stage) => {
            const stageLeads = filteredPipelineLeads
              .filter((lead) => lead.leadStatus === stage.status)
              .sort((left, right) => {
                if (stage.status === "nouveau") {
                  return (
                    new Date(right.createdAt).getTime() -
                    new Date(left.createdAt).getTime()
                  );
                }

                const leftHasApproval = Boolean(
                  getLeadFollowUpSummary(followUpTasks, left.id, left.quote?.id)
                    .pending,
                );
                const rightHasApproval = Boolean(
                  getLeadFollowUpSummary(
                    followUpTasks,
                    right.id,
                    right.quote?.id,
                  ).pending,
                );
                if (leftHasApproval !== rightHasApproval) {
                  return leftHasApproval ? -1 : 1;
                }

                const leftRank = promotedLeadIds.indexOf(left.id);
                const rightRank = promotedLeadIds.indexOf(right.id);

                if (leftRank === -1 && rightRank === -1) return 0;
                if (leftRank === -1) return 1;
                if (rightRank === -1) return -1;
                return leftRank - rightRank;
              });
            return (
              <section
                key={stage.status}
                className={styles.pipelineColumn}
                data-tone={stage.tone}
                data-transition-target={
                  transitionCue && stage.status === transitionCue.targetStatus
                    ? "true"
                    : undefined
                }
                ref={(node) => {
                  pipelineColumnRefs.current[stage.status] =
                    node as HTMLDivElement | null;
                }}
              >
                <header className={styles.pipelineColumnHeader}>
                  <span className={styles.pipelineStatusDot} />
                  <div>
                    <h2>{stage.shortLabel}</h2>
                    <p>{stage.label}</p>
                  </div>
                  <span>{stageLeads.length}</span>
                </header>
                <div
                  className={styles.pipelineColumnBody}
                  data-pipeline-column-body
                >
                  {stageLeads.length > 0 ? (
                    stageLeads.map((lead) => {
                      const action =
                        actionByLeadId.get(lead.id) ??
                        createPipelineFallbackAction(lead);
                      const assignedIds = badgeStore.assignments[lead.id] ?? [];
                      const badges = [
                        ...buildSystemBadges(lead),
                        ...buildFollowUpTaskBadges(lead, followUpTasks),
                        ...badgeStore.definitions.filter((badge) =>
                          assignedIds.includes(badge.id),
                        ),
                      ];
                      return (
                        <ActionCard
                          key={action.id}
                          lead={lead}
                          action={action}
                          badges={badges}
                          currentUserId={currentUserId}
                          isPrimaryPending={pendingLeadId === lead.id}
                          isPrimaryConfirmed={confirmedLeadId === lead.id}
                          isArriving={arrivalLeadId === lead.id}
                          displayDeadlineLabel={
                            stage.status === "nouveau"
                              ? formatLeadReceivedAge(
                                  lead.createdAt,
                                  relativeTimeNow,
                                )
                              : undefined
                          }
                          onPrimary={handlePrimary}
                          onOpenDetails={(value) => openLeadDetails(value)}
                          onSecondary={handleSecondary}
                        />
                      );
                    })
                  ) : (
                    <div className={styles.pipelineEmpty}>Aucun lead</div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {detailsLead && (
        <Suspense fallback={null}>
          <LeadDetailsDialog
            lead={detailsLead}
            action={detailsAction ?? null}
            initialSection={detailsInitialSection}
            systemBadges={buildSystemBadges(
              detailsLead,
              interactionsQuery.data?.callCounts,
            )}
            customBadges={badgeStore.definitions}
            assignedBadgeIds={badgeStore.assignments[detailsLead.id] ?? []}
            followUpTasks={followUpsQuery.data ?? []}
            comments={detailsComments}
            commentsLoading={
              interactionsQuery.isLoading && !detailsLead.id.startsWith("qa-")
            }
            commentsError={
              interactionsQuery.isError && !detailsLead.id.startsWith("qa-")
            }
            interactionsLoading={
              interactionsQuery.isLoading && !detailsLead.id.startsWith("qa-")
            }
            interactionsError={
              interactionsQuery.isError && !detailsLead.id.startsWith("qa-")
            }
            onRetryInteractions={() => void interactionsQuery.refetch()}
            isCommentPending={addCommentMutation.isPending}
            downloadingQuoteId={downloadingQuoteId}
            currentUserId={currentUserId}
            currentUserName={currentUserName}
            onClose={closeLeadDetails}
            onPrimary={handlePrimary}
            availableActions={detailsAvailableActions}
            onCommercialAction={(actionDefinition) => {
              const fallbackAction =
                detailsAction ?? createPipelineFallbackAction(detailsLead);
              void runLeadAction(detailsLead, fallbackAction, actionDefinition);
            }}
            onTogglePriority={togglePriority}
            onToggleTreatment={toggleTreatment}
            onAddComment={(content) => addLeadComment(detailsLead, content)}
            onToggleBadge={(badgeId) =>
              toggleCustomBadge(detailsLead.id, badgeId)
            }
            onCreateBadge={(label, color) =>
              createCustomBadge(detailsLead.id, label, color)
            }
            onDownloadQuote={() => {
              if (detailsLead.quote) downloadQuote(detailsLead.quote);
            }}
            publicQuoteLinkLoading={
              publicLinkLoadingId === detailsLead.quote?.id
            }
          />
        </Suspense>
      )}

      {callAction && (
        <Suspense fallback={null}>
          {currentProject?.callingMode === "browser_recording" ? (
            <BrowserCallRecorder
              leadId={callAction.lead.id}
              contactName={callAction.lead.company}
              phone={callAction.lead.phone}
              onCancel={() => {
                void releaseActionTreatment(callAction.treatmentLease);
                setCallAction(null);
              }}
              onFinished={({ sessionId, durationSeconds }) => {
                setCallAction(null);
                setDialog({
                  ...callAction,
                  recordingSessionId: sessionId,
                  recordedDurationSeconds: durationSeconds,
                });
              }}
            />
          ) : (
            <FakeSoftphone
              contactName={callAction.lead.company}
              phone={callAction.lead.phone}
              onCancel={() => {
                void releaseActionTreatment(callAction.treatmentLease);
                setCallAction(null);
              }}
              onFinished={({ durationSeconds }) => {
                setCallAction(null);
                setDialog({
                  ...callAction,
                  recordedDurationSeconds: durationSeconds,
                });
              }}
            />
          )}
        </Suspense>
      )}

      {dialog && (
        <Suspense fallback={null}>
          <QuickActionDialog
            lead={leadById.get(dialog.lead.id) ?? dialog.lead}
            action={dialog.action}
            isPending={isExecuting}
            error={actionError}
            onClose={() => {
              if (!isExecuting) {
                void releaseActionTreatment(dialog.treatmentLease);
                setDialog(null);
              }
            }}
            onComplete={completeQuickAction}
          />
        </Suspense>
      )}

      {quoteLead && projectId && (
        <Suspense fallback={null}>
          <QuoteCreationDialog
            projectId={projectId}
            lead={{
              id: quoteLead.id,
              name: quoteLead.company,
              email: quoteLead.email,
            }}
            onClose={() => {
              void releaseActionTreatment(quoteTreatmentLease);
              setQuoteTreatmentLease(null);
              setQuoteLead(null);
            }}
            onCreated={(quote) => void quoteCreated(quote)}
          />
        </Suspense>
      )}

      {toast && (
        <div className={styles.toast} role="status">
          <CheckCircle2 size={17} />
          <span>{toast}</span>
          <button
            type="button"
            aria-label="Fermer la notification"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {transitionCue && (
        <TransitionOverlay
          cue={transitionCue}
          targetRect={transitionTargetRect}
          onDone={() => {
            setArrivalLeadId(transitionCue.leadId);
            setPendingLeadId(null);
            setConfirmedLeadId(null);
            setTransitionCue(null);
            setTransitionTargetRect(null);
          }}
        />
      )}
    </section>
  );
}
