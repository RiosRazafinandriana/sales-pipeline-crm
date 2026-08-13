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
  getLeadCallOutcome,
  getReminderContext,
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

function getProjectContext(lead: CommercialLead): string {
  const values = lead.customFields;
  const destination =
    values.destination ??
    values.projet ??
    values.type_de_service ??
    values.type_service;

  return destination ? `Projet : ${String(destination)}` : lead.description;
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
  > & { preferredBucket: ActionBucket; statusLabel: string },
): CommercialAction {
  const preferredBucket = projectedBucket(lead, input.preferredBucket);
  const schedule = projectedSchedule(lead, preferredBucket);

  return {
    ...input,
    label: lead.company,
    id: `${lead.id}-${input.primaryKind}`,
    leadId: lead.id,
    bucket: schedule.bucket,
    deadlineLabel: schedule.deadlineLabel,
  };
}

function getCustomString(lead: CommercialLead, ...keys: string[]): string {
  for (const key of keys) {
    const value = lead.customFields[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function normalizeStatus(value?: string): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

function buildPaymentAction(
  lead: CommercialLead,
  project: string,
): CommercialAction | null {
  if (!lead.quote) return null;
  const quoteStatus = normalizeStatus(lead.quote.status);
  const paymentStatus = lead.quote.paymentStatus ?? "unpaid";
  if (quoteStatus !== "signe" || paymentStatus === "paid") return null;

  const total = lead.quote.amountTtc ?? 0;
  const paid = lead.quote.paidAmount ?? 0;
  const remaining = Math.max(0, total - paid);

  return createAction(lead, {
    category: "quote",
    tone: paymentStatus === "partial" ? "warning" : "success",
    statusLabel: paymentStatus === "partial" ? "ACOMPTE REÇU" : "DEVIS SIGNÉ",
    label: "PAIEMENT À SUIVRE",
    reason:
      paymentStatus === "partial"
        ? "Un solde reste à enregistrer pour ce devis"
        : "Le client a signé : organisez puis enregistrez le règlement",
    context: [
      project,
      remaining > 0
        ? `Reste à payer : ${formatMoney(remaining, lead.quote.currency)}`
        : lead.quote.number,
    ],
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
  const project = getProjectContext(lead);
  const communicationStatus = getLeadCallOutcome(lead);
  const plannedType = getCustomString(
    lead,
    "next_action",
    "prochaine_action",
    "type_rdv",
  ).toLocaleLowerCase("fr");

  if (lead.leadStatus === "perdu") {
    return null;
  }

  const paymentAction = buildPaymentAction(lead, project);
  if (paymentAction) return paymentAction;

  if (lead.leadStatus === "acquis") return null;

  if (plannedType.includes("rdv") || plannedType.includes("rendez-vous")) {
    return createAction(lead, {
      category: "appointment",
      tone: "info",
      statusLabel: "RDV",
      label: "RDV À PRÉPARER", // Maintenu pour la cohérence, mais le nom du lead sera le titre
      reason: "Un rendez-vous commercial est planifié",
      context: [project, "Vérifier les objectifs et les points de décision"],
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
      label: "NUMÉRO À VÉRIFIER",
      reason: "Le numéro actuel ne permet pas de joindre ce prospect",
      context: [project, lead.email || "Aucune adresse e-mail disponible"],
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
        label: "NOUVEAU LEAD À PRENDRE EN CHARGE",
        reason: lead.isPriority
          ? "Score élevé · prise en charge prioritaire"
          : "Lead reçu et pas encore qualifié",
        context: [project, `Source : ${lead.source}`],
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
        label: "PREMIER CONTACT À EFFECTUER",
        reason: "Qualification à poursuivre avec le prospect",
        context: [project, `Score commercial : ${lead.score}/100`],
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
        category: "call",
        tone: "warning",
        statusLabel: isVoicemail ? "MESSAGERIE" : isNrp ? "NRP" : "RAPPEL",
        label: isVoicemail
          ? "RAPPEL APRÈS MESSAGERIE"
          : isNrp
            ? "RAPPEL APRÈS NRP"
            : isAnswered
              ? "RAPPEL DEMANDÉ"
              : "RAPPEL PLANIFIÉ",
        reason: isVoicemail
          ? "Un message vocal a été laissé lors du dernier appel"
          : isNrp
            ? "Le prospect n’a pas répondu à la dernière tentative"
            : isAnswered
              ? "Le prospect a répondu et souhaite être rappelé"
              : "Une reprise de contact est planifiée",
        context: [
          project,
          isNrp && Number.isFinite(attemptValue)
            ? `Tentative NRP : ${attemptValue}/${limitValue}`
            : getReminderContext(lead),
        ],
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
        label: quoteReady ? "DEVIS À ENVOYER" : "DEVIS À COMPLÉTER",
        reason: quoteReady
          ? "Le document est prêt et attend votre validation"
          : "Le brouillon doit être finalisé avant envoi",
        context: [
          project,
          lead.quote
            ? `${lead.quote.number}${quoteAmount ? ` · ${formatMoney(quoteAmount, lead.quote.currency)}` : ""}`
            : "Aucun devis créé pour ce lead",
        ],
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
        label: "DEVIS EN ATTENTE",
        reason: "Le devis a été envoyé, une réponse est attendue",
        context: [
          project,
          lead.quote
            ? `${lead.quote.number}${lead.quote.amountTtc ? ` · ${formatMoney(lead.quote.amountTtc, lead.quote.currency)}` : ""}`
            : "Proposition envoyée",
        ],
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
        label: "RÉPONSE CLIENT À TRAITER",
        reason: "Une réponse a été reçue après l’envoi du devis",
        context: [
          project,
          lead.quote?.number
            ? `Concerne le devis ${lead.quote.number}`
            : "Réponse commerciale reçue",
        ],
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
          label: `RELANCE ${day} À VALIDER`,
          reason: `${pending.stepLabel} attend votre validation avant envoi`,
          context: [
            project,
            lead.quote?.number ?? "Relance commerciale",
          ],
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
          label: `RELANCE ${day} PLANIFIÉE`,
          reason: `${next.stepLabel} sera proposée à validation à son échéance`,
          context: [project, lead.quote?.number ?? "Relance commerciale"],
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
          label: "CYCLE DE RELANCE TERMINÉ",
          reason: "Toutes les relances prévues ont été traitées sans réponse",
          context: [project, "Décision commerciale requise"],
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
        label: "SUIVI COMMERCIAL",
        reason: "Aucune échéance automatique active pour ce lead",
        context: [
          project,
          lead.quote
            ? `${lead.quote.number}${lead.quote.amountTtc ? ` · ${formatMoney(lead.quote.amountTtc, lead.quote.currency)}` : ""}`
            : "Relance commerciale",
        ],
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
