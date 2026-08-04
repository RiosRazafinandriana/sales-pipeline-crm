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

type ActionWithStatusLabel = CommercialAction & { statusLabel?: string };

function getCustomString(lead: CommercialLead, ...keys: string[]): string {
  for (const key of keys) {
    const value = lead.customFields[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function formatMoney(value?: number, currency = "EUR"): string {
  if (typeof value !== "number") return "";

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function getFallbackBucket(lead: CommercialLead): ActionBucket {
  if (lead.overdue) return "overdue";
  if (lead.dueToday || lead.isPriority) return "today";
  return "upcoming";
}

function getFallbackDeadlineLabel(lead: CommercialLead): string {
  if (!lead.appointmentAt) return lead.isPriority ? "À traiter" : "Suivi";

  const date = new Date(lead.appointmentAt);
  if (Number.isNaN(date.getTime())) return "À planifier";

  const time = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);

  return `${day} · ${time}`;
}

export function getCompactActionStatusLabel(action: CommercialAction): string {
  const statusLabel = (action as ActionWithStatusLabel).statusLabel?.trim();
  if (statusLabel) return statusLabel;

  switch (action.primaryKind) {
    case "take-lead":
      return "NOUVEAU";
    case "call":
      return action.nrpAttempt ? "RAPPEL" : "APPEL";
    case "create-quote":
    case "complete-quote":
    case "send-quote":
      return "DEVIS";
    case "quote-tracking":
      return "SUIVI";
    case "validate-follow-up":
      return "RELANCE";
    case "process-response":
      return "RÉPONSE";
    case "fix-phone":
      return "CONTACT";
    case "prepare-reminder":
      return "RAPPEL À PLANIFIER";
    case "prepare-appointment":
      return "RDV À PLANIFIER";
    case "view-history":
      return "HISTORIQUE";
    default:
      return "ACTION";
  }
}

export function getCompactActionContext(
  action: CommercialAction,
  lead: CommercialLead,
): string {
  const communicationStatus = getLeadCallOutcome(lead);
  const appointmentType = getCustomString(
    lead,
    "appointment_type",
    "type_rdv",
    "prochaine_action",
    "next_action",
  ).toLowerCase();

  if (action.primaryKind === "take-lead") {
    return lead.owner === "Non assigné"
      ? "Lead non attribué"
      : "Lead à prendre en charge";
  }

  if (action.primaryKind === "fix-phone") {
    return "Numéro à vérifier";
  }

  if (action.primaryKind === "call") {
    if (communicationStatus === "messagerie") {
      return "Messagerie";
    }

    if (communicationStatus === "nrp") return "NRP";

    if (communicationStatus === "a_repondu") return "Rappel demandé";

    return getReminderContext(lead);
  }

  if (action.primaryKind === "prepare-appointment") {
    if (
      appointmentType.includes("rdv_closing") ||
      appointmentType.includes("closing")
    ) {
      return "RDV closing";
    }

    if (
      appointmentType.includes("rdv_decouverte") ||
      appointmentType.includes("decouverte")
    ) {
      return "RDV découverte";
    }

    return lead.appointmentAt ? "RDV planifié" : "Rendez-vous à préparer";
  }

  if (
    action.primaryKind === "create-quote" ||
    action.primaryKind === "complete-quote" ||
    action.primaryKind === "send-quote"
  ) {
    const quoteNumber = lead.quote?.number ?? "";
    const quoteAmount = formatMoney(
      lead.quote?.amountTtc,
      lead.quote?.currency,
    );

    if (quoteNumber && quoteAmount) {
      return `${quoteNumber} · ${quoteAmount}`;
    }

    if (quoteNumber) {
      return quoteNumber;
    }

    return lead.quote?.documentUrl ? "Devis prêt" : "Devis à préparer";
  }

  if (action.primaryKind === "quote-tracking") {
    return lead.quote?.number ? `Suivi ${lead.quote.number}` : "Devis envoyé";
  }

  if (action.primaryKind === "validate-follow-up") {
    return lead.quote?.number ? `Relance ${lead.quote.number}` : "Relance à valider";
  }

  if (action.primaryKind === "process-response") {
    return lead.quote?.number ? `Réponse sur ${lead.quote.number}` : "Réponse reçue";
  }

  if (action.primaryKind === "prepare-reminder") {
    return lead.reminderAt ? "Rappel planifié" : "Rappel à planifier";
  }

  return action.reason;
}

export function getScoreBand(score: number): "low" | "medium" | "high" {
  if (score >= 80) return "high";
  if (score >= 55) return "medium";
  return "low";
}

export function createAppointmentPlanningAction(
  lead: CommercialLead,
  baseAction?: CommercialAction | null,
): CommercialAction {
  return {
    id: `${lead.id}-manual-prepare-appointment`,
    leadId: lead.id,
    category: "appointment",
    bucket: baseAction?.bucket ?? getFallbackBucket(lead),
    tone: "info",
    label: getCommercialLeadActionLabel(CommercialLeadAction.PlanReminder),
    reason: "Planifier un rappel avec le prospect.",
    deadlineLabel: baseAction?.deadlineLabel ?? "À planifier",
    context: ["Rappel commercial"],
    primaryLabel: getCommercialLeadActionLabel(CommercialLeadAction.PlanReminder),
    primaryKind: "prepare-reminder",
    secondaryActions: [
      getCommercialLeadActionLabel(CommercialLeadAction.SendConfirmation),
      getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
    ],
    priorityRank: baseAction?.priorityRank ?? 45,
  };
}

export function createPipelineFallbackAction(
  lead: CommercialLead,
): CommercialAction {
  if (lead.leadStatus === "acquis" || lead.leadStatus === "perdu") {
    return {
      id: `${lead.id}-pipeline-history`,
      leadId: lead.id,
      category: "other",
      bucket: getFallbackBucket(lead),
      tone: lead.leadStatus === "acquis" ? "success" : "neutral",
      label: lead.leadStatus === "acquis" ? "Client acquis" : "Lead perdu",
      reason: "Consulter le suivi commercial du lead.",
      deadlineLabel: getFallbackDeadlineLabel(lead),
      context: ["Historique commercial"],
      primaryLabel:
        lead.leadStatus === "acquis" ? "Démarrer la suite" : "Voir l’historique",
      primaryKind: "view-history",
      secondaryActions: [
        getCommercialLeadActionLabel(CommercialLeadAction.PlanAppointment),
        getCommercialLeadActionLabel(CommercialLeadAction.OpenDetails),
      ],
      priorityRank: 10,
    };
  }

  return createAppointmentPlanningAction(lead);
}
