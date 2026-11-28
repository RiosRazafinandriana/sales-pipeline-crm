import type {
  ActionBucket,
  CommercialAction,
  CommercialLead,
} from "./commercialDashboard.types";
import {
  CommercialLeadAction,
  getCommercialLeadActionLabel,
} from "./commercialActionRegistry";
import {
  getAppointmentContextLabel,
  getAppointmentType,
  getCallContextLabel,
  getLeadCallOutcome,
} from "./commercialInteractionModel";
import type { FollowUpTask } from "@/features/follow-ups/model/follow-up.types";
import {
  formatFollowUpDay,
  getLeadFollowUpSummary,
} from "@/features/follow-ups/model/follow-up.utils";

function stableNumber(value: string): number {
  return [...value].reduce(
    (total, character) => (total * 31 + character.charCodeAt(0)) % 997,
    17,
  );
}

function formatMoney(value: number, currency = "EUR"): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function getBucketFromDate(value: string): ActionBucket {
  const deadline = new Date(value);
  const now = new Date();

  if (Number.isNaN(deadline.getTime())) return "upcoming";
  if (deadline.getTime() < now.getTime() - 15 * 60_000) return "overdue";
  if (deadline.getTime() <= now.getTime() + 30 * 60_000) return "now";

  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  return deadline <= endOfToday ? "today" : "upcoming";
}

function formatDeadline(value: string): string {
  const date = new Date(value);
  const now = new Date();

  if (Number.isNaN(date.getTime())) return "Échéance à définir";

  const time = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);

  if (date.toDateString() === now.toDateString()) {
    return `Aujourd’hui · ${time}`;
  }

  return `${day} · ${time}`;
}

function projectedSchedule(
  lead: CommercialLead,
  preferredBucket: ActionBucket,
): Pick<CommercialAction, "bucket" | "deadlineLabel"> {
  const scheduledAt = lead.reminderAt ?? lead.appointmentAt;
  if (scheduledAt) {
    return {
      bucket: getBucketFromDate(scheduledAt),
      deadlineLabel: formatDeadline(scheduledAt),
    };
  }

  if (lead.leadStatus === "a_recontacter") {
    return { bucket: "upcoming", deadlineLabel: "Rappel à planifier" };
  }

  const hash = stableNumber(lead.id);
  const hour = 9 + (hash % 9);
  const minute = hash % 2 === 0 ? "00" : "30";

  switch (preferredBucket) {
    case "overdue":
      return {
        bucket: "overdue",
        deadlineLabel: `En retard · ${1 + (hash % 6)} h`,
      };
    case "now":
      return { bucket: "now", deadlineLabel: "Maintenant" };
    case "today":
      return {
        bucket: "today",
        deadlineLabel: `Aujourd’hui · ${hour} h ${minute}`,
      };
    default:
      return {
        bucket: "upcoming",
        deadlineLabel: `${hash % 3 === 0 ? "Demain" : "Dans 2 jours"} · ${hour} h ${minute}`,
      };
  }
}

function projectedBucket(
  lead: CommercialLead,
  fallback: ActionBucket,
): ActionBucket {
  const scheduledAt = lead.reminderAt ?? lead.appointmentAt;
  if (scheduledAt) return getBucketFromDate(scheduledAt);
  if (lead.isPriority && fallback === "today") return "now";
  return fallback;
}

function createAction(
  lead: CommercialLead,
  input: Omit<
    CommercialAction,
    "id" | "leadId" | "bucket" | "deadlineLabel"
  > & { preferredBucket: ActionBucket },
): CommercialAction {
  const preferredBucket = projectedBucket(lead, input.preferredBucket);
  const schedule = projectedSchedule(lead, preferredBucket);

  return {
    ...input,
    id: `${lead.id}-${input.primaryKind}`,
    leadId: lead.id,
    bucket: schedule.bucket,
    deadlineLabel: schedule.deadlineLabel,
  };
}

function normalizeStatus(value?: string): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

function buildPaymentAction(
  lead: CommercialLead,
): CommercialAction | null {
  if (!lead.quote) return null;
  const quoteStatus = normalizeStatus(lead.quote.status);
  const paymentStatus = lead.quote.paymentStatus ?? "unpaid";
  if (quoteStatus !== "signe" || paymentStatus === "paid") return null;

  return createAction(lead, {
    category: "quote",
    tone: paymentStatus === "partial" ? "warning" : "success",
    statusLabel: paymentStatus === "partial" ? "ACOMPTE REÇU" : "DEVIS SIGNÉ",
    contextLabel:
      paymentStatus === "partial"
        ? "Solde à enregistrer"
        : "Paiement à enregistrer",
    reason:
      paymentStatus === "partial"
        ? "Un solde reste à enregistrer pour ce devis"
        : "Le client a signé : organisez puis enregistrez le règlement",
    primaryLabel: getCommercialLeadActionLabel(
      CommercialLeadAction.RecordPayment,
    ),
    primaryKind: "record-payment",
    secondaryActions: [
      getCommercialLeadActionLabel(CommercialLeadAction.Call),
      getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
      getCommercialLeadActionLabel(CommercialLeadAction.PlanReminder),
      ...(lead.leadStatus === "a_repondu"
        ? ["Confirmer l’affaire gagnée"]
        : []),
      getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
    ],
    priorityRank: paymentStatus === "partial" ? 96 : 92,
    preferredBucket: "upcoming",
  });
}

export function buildCommercialAction(
  lead: CommercialLead,
  followUpTasks: FollowUpTask[] = [],
): CommercialAction | null {
  const communicationStatus = getLeadCallOutcome(lead);
  const appointmentType = getAppointmentType(lead);

  if (lead.leadStatus === "perdu") {
    return null;
  }

  const paymentAction = buildPaymentAction(lead);
  if (paymentAction) return paymentAction;

  if (lead.leadStatus === "acquis") return null;

  if (appointmentType) {
    return createAction(lead, {
      category: "appointment",
      tone: "info",
      statusLabel: "RDV",
      contextLabel: getAppointmentContextLabel(lead),
      reason: "Un rendez-vous commercial est planifié",
      primaryLabel: getCommercialLeadActionLabel(
        CommercialLeadAction.PlanAppointment,
      ),
      primaryKind: "prepare-appointment",
      secondaryActions: [
        getCommercialLeadActionLabel(CommercialLeadAction.EditAppointment),
        getCommercialLeadActionLabel(CommercialLeadAction.SendConfirmation),
        getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
      ],
      priorityRank: 55,
      preferredBucket: "upcoming",
    });
  }

  if (!lead.phone || communicationStatus === "non_attribué") {
    return createAction(lead, {
      category: "other",
      tone: "danger",
      statusLabel: "CONTACT",
      contextLabel: "Numéro à vérifier",
      reason: "Le numéro actuel ne permet pas de joindre ce prospect",
      primaryLabel: getCommercialLeadActionLabel(CommercialLeadAction.FixPhone),
      primaryKind: "fix-phone",
      secondaryActions: [
        getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
        getCommercialLeadActionLabel(CommercialLeadAction.SearchContact),
        getCommercialLeadActionLabel(CommercialLeadAction.AddComment),
        getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
      ],
      priorityRank: 82,
      preferredBucket: "now",
    });
  }

  switch (lead.leadStatus) {
    case "nouveau":
      return createAction(lead, {
        category: "other",
        tone: lead.isPriority ? "warning" : "info",
        statusLabel: "NOUVEAU",
        contextLabel: "Lead à prendre en charge",
        reason: lead.isPriority
          ? "Score élevé · prise en charge prioritaire"
          : "Lead reçu et pas encore qualifié",
        primaryLabel: getCommercialLeadActionLabel(CommercialLeadAction.TakeLead),
        primaryKind: "take-lead",
        secondaryActions: [
          getCommercialLeadActionLabel(CommercialLeadAction.Call),
          getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
          getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
        ],
        priorityRank: lead.isPriority ? 78 : 35,
        preferredBucket: lead.isPriority ? "now" : "today",
      });

    case "en_qualification":
      return createAction(lead, {
        category: "call",
        tone: lead.isPriority ? "warning" : "info",
        statusLabel: "APPEL",
        contextLabel: getCallContextLabel(lead),
        reason: "Qualification à poursuivre avec le prospect",
        primaryLabel: getCommercialLeadActionLabel(CommercialLeadAction.Call),
        primaryKind: "call",
        secondaryActions: [
          getCommercialLeadActionLabel(CommercialLeadAction.PlanAppointment),
          getCommercialLeadActionLabel(CommercialLeadAction.CreateQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
          getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
          getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
        ],
        priorityRank: 50,
        preferredBucket: lead.isPriority ? "now" : "today",
      });

    case "a_recontacter": {
      const rawAttemptValue =
        lead.customFields.nrp_attempts ?? lead.customFields.tentatives_nrp;
      const attemptValue =
        rawAttemptValue === undefined ? undefined : Number(rawAttemptValue);
      const limitValue = Number(
        lead.customFields.nrp_max_attempts ?? lead.customFields.nrp_limit ?? 5,
      );
      const isVoicemail = communicationStatus === "messagerie";
      const isNrp = communicationStatus === "nrp";
      const isAnswered = communicationStatus === "a_repondu";

      return createAction(lead, {
        category: "reminder",
        tone: "warning",
        statusLabel: "RAPPEL",
        contextLabel: getCallContextLabel(lead),
        reason: isVoicemail
          ? "Un message vocal a été laissé lors du dernier appel"
          : isNrp
            ? "Le prospect n’a pas répondu à la dernière tentative"
            : isAnswered
              ? "Le prospect a répondu et souhaite être rappelé"
              : "Une reprise de contact est planifiée",
        primaryLabel: getCommercialLeadActionLabel(CommercialLeadAction.Call),
        primaryKind: "call",
        secondaryActions: [
          getCommercialLeadActionLabel(
            CommercialLeadAction.RescheduleReminder,
          ),
          getCommercialLeadActionLabel(CommercialLeadAction.CreateQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
          getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
          getCommercialLeadActionLabel(CommercialLeadAction.ViewHistory),
        ],
        priorityRank: 80,
        preferredBucket: "today",
        nrpAttempt:
          isNrp && Number.isFinite(attemptValue) ? attemptValue : undefined,
        nrpLimit: isNrp ? limitValue : undefined,
      });
    }

    case "devis_a_envoyer": {
      const quoteReady = Boolean(lead.quote?.documentUrl);
      const quoteAmount = lead.quote?.amountTtc;

      return createAction(lead, {
        category: "quote",
        tone: quoteReady ? "warning" : "info",
        statusLabel: "DEVIS",
        contextLabel: lead.quote?.number
          ? `${lead.quote.number}${quoteAmount ? ` · ${formatMoney(quoteAmount, lead.quote.currency)}` : ""}`
          : quoteReady
            ? "Devis prêt"
            : "Devis à préparer",
        reason: quoteReady
          ? "Le document est prêt et attend votre validation"
          : "Le brouillon doit être finalisé avant envoi",
        primaryLabel: quoteReady
          ? getCommercialLeadActionLabel(CommercialLeadAction.SendQuote)
          : lead.quote
            ? getCommercialLeadActionLabel(
                CommercialLeadAction.CompleteQuote,
              )
            : getCommercialLeadActionLabel(CommercialLeadAction.CreateQuote),
        primaryKind: quoteReady
          ? "send-quote"
          : lead.quote
            ? "complete-quote"
            : "create-quote",
        secondaryActions: [
          getCommercialLeadActionLabel(CommercialLeadAction.PreviewQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.DownloadQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.EditQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
        ],
        priorityRank: quoteReady ? 60 : 40,
        preferredBucket: quoteReady ? "now" : "today",
      });
    }

    case "devis_envoyé":
      return createAction(lead, {
        category: "quote",
        tone: "neutral",
        statusLabel: "ENVOYÉ",
        contextLabel: lead.quote?.number
          ? `Suivi ${lead.quote.number}`
          : "Devis envoyé",
        reason: "Le devis a été envoyé, une réponse est attendue",
        primaryLabel: getCommercialLeadActionLabel(
          CommercialLeadAction.QuoteTracking,
        ),
        primaryKind: "quote-tracking",
        secondaryActions: [
          getCommercialLeadActionLabel(CommercialLeadAction.MoveToRelance),
          getCommercialLeadActionLabel(CommercialLeadAction.PlanReminder),
          getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
          getCommercialLeadActionLabel(CommercialLeadAction.DownloadQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
        ],
        priorityRank: 20,
        preferredBucket: "upcoming",
      });

    case "a_repondu":
      return createAction(lead, {
        category: "response",
        tone: "success",
        statusLabel: "RÉPONSE",
        contextLabel: lead.quote?.number
          ? `Réponse sur ${lead.quote.number}`
          : "Réponse reçue",
        reason: "Une réponse a été reçue après l’envoi du devis",
        primaryLabel: getCommercialLeadActionLabel(
          CommercialLeadAction.ProcessResponse,
        ),
        primaryKind: "process-response",
        secondaryActions: [
          getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
          getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
          getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
        ],
        priorityRank: 90,
        preferredBucket: "now",
      });

    case "a_relancer": {
      const summary = getLeadFollowUpSummary(
        followUpTasks,
        lead.id,
        lead.quote?.id,
      );
      const pending = summary.pending;
      const next = summary.nextScheduled;

      if (pending) {
        const day = formatFollowUpDay(pending.delayDays);
        const action = createAction(lead, {
          category: "follow-up",
          tone: "danger",
          statusLabel: `RELANCE ${day}`,
          contextLabel: lead.quote?.number
            ? `Relance ${lead.quote.number}`
            : "Relance à valider",
          reason: `${pending.stepLabel} attend votre validation avant envoi`,
          primaryLabel: getCommercialLeadActionLabel(
            CommercialLeadAction.ValidateFollowUp,
          ),
          primaryKind: "validate-follow-up",
          secondaryActions: [
            getCommercialLeadActionLabel(CommercialLeadAction.DownloadQuote),
            getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
            getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
          ],
          priorityRank: 110,
          preferredBucket: "overdue",
          followUpId: pending.id,
        });
        return {
          ...action,
          bucket: getBucketFromDate(pending.scheduledAt),
          deadlineLabel: formatDeadline(pending.scheduledAt),
        };
      }

      if (next) {
        const day = formatFollowUpDay(next.delayDays);
        const action = createAction(lead, {
          category: "follow-up",
          tone: "info",
          statusLabel: `RELANCE ${day}`,
          contextLabel: `${next.stepLabel} sera proposée à validation à son échéance`,
          reason: `${next.stepLabel} sera proposée à validation à son échéance`,
          primaryLabel: getCommercialLeadActionLabel(
            CommercialLeadAction.ViewHistory,
          ),
          primaryKind: "view-history",
          secondaryActions: [
            getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
            getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
            getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
          ],
          priorityRank: 45,
          preferredBucket: "upcoming",
        });
        return {
          ...action,
          bucket: getBucketFromDate(next.scheduledAt),
          deadlineLabel: formatDeadline(next.scheduledAt),
        };
      }

      if (summary.cycleComplete) {
        return createAction(lead, {
          category: "follow-up",
          tone: "warning",
          statusLabel: "SANS RÉPONSE",
          contextLabel: "Cycle de relance terminé",
          reason: "Toutes les relances prévues ont été traitées sans réponse",
          primaryLabel: getCommercialLeadActionLabel(
            CommercialLeadAction.ViewHistory,
          ),
          primaryKind: "view-history",
          secondaryActions: [
            getCommercialLeadActionLabel(CommercialLeadAction.SendMessage),
            getCommercialLeadActionLabel(CommercialLeadAction.MarkLost),
            getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
          ],
          priorityRank: 65,
          preferredBucket: "now",
        });
      }

      return createAction(lead, {
        category: "follow-up",
        tone: "warning",
        statusLabel: "RELANCE",
        contextLabel: "Aucune relance planifiée",
        reason: "Aucune échéance automatique active pour ce lead",
        primaryLabel: getCommercialLeadActionLabel(CommercialLeadAction.ViewHistory),
        primaryKind: "view-history",
        secondaryActions: [
          getCommercialLeadActionLabel(CommercialLeadAction.DownloadQuote),
          getCommercialLeadActionLabel(CommercialLeadAction.PlanReminder),
          getCommercialLeadActionLabel(CommercialLeadAction.Cancel),
          getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
        ],
        priorityRank: 50,
        preferredBucket: "now",
      });
    }
  }
}

export function buildCommercialActions(
  leads: CommercialLead[],
  followUpTasks: FollowUpTask[] = [],
): CommercialAction[] {
  return leads
    .map((lead) => buildCommercialAction(lead, followUpTasks))
    .filter((action): action is CommercialAction => Boolean(action))
    .sort((left, right) => {
      if (Boolean(left.followUpId) !== Boolean(right.followUpId)) {
        return left.followUpId ? -1 : 1;
      }
      const bucketOrder: Record<ActionBucket, number> = {
        overdue: 0,
        now: 1,
        today: 2,
        upcoming: 3,
      };
      return (
        bucketOrder[left.bucket] - bucketOrder[right.bucket] ||
        right.priorityRank - left.priorityRank
      );
    });
}
