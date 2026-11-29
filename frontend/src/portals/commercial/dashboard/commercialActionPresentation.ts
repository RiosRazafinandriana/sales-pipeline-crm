import type {
  ActionBucket,
  CommercialAction,
  CommercialLead,
} from "./commercialDashboard.types";
import {
  CommercialLeadAction,
  getCommercialLeadActionLabel,
} from "./commercialActionRegistry";
import { getCallContextLabel } from "./commercialInteractionModel";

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
  return action.statusLabel;
}

export function getScoreBand(score: number): "low" | "medium" | "high" {
  if (score >= 80) return "high";
  if (score >= 55) return "medium";
  return "low";
}

export function formatLeadReceivedAge(
  createdAt: string,
  now = Date.now(),
): string {
  const createdAtTimestamp = new Date(createdAt).getTime();
  if (Number.isNaN(createdAtTimestamp)) return "Date de réception inconnue";

  const elapsedMinutes = Math.floor(
    Math.max(0, now - createdAtTimestamp) / 60_000,
  );
  if (elapsedMinutes < 1) return "Reçu à l’instant";
  if (elapsedMinutes < 60) return `Reçu il y a ${elapsedMinutes} min`;

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) {
    return `Reçu il y a ${elapsedHours} h`;
  }

  const elapsedDays = Math.floor(elapsedHours / 24);
  return `Reçu il y a ${elapsedDays} jour${elapsedDays > 1 ? "s" : ""}`;
}

export function createReminderPlanningAction(
  lead: CommercialLead,
  baseAction?: CommercialAction | null,
): CommercialAction {
  return {
    id: `${lead.id}-manual-prepare-reminder`,
    leadId: lead.id,
    category: "reminder",
    bucket: baseAction?.bucket ?? getFallbackBucket(lead),
    tone: "info",
    statusLabel: "RAPPEL",
    contextLabel: getCallContextLabel(lead),
    reason: "Planifier un rappel avec le prospect.",
    deadlineLabel: baseAction?.deadlineLabel ?? "À planifier",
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
      statusLabel: lead.leadStatus === "acquis" ? "ACQUIS" : "PERDU",
      contextLabel: "Historique commercial",
      reason: "Consulter le suivi commercial du lead.",
      deadlineLabel: getFallbackDeadlineLabel(lead),
      primaryLabel: "Voir l’historique",
      primaryKind: "view-history",
      secondaryActions: [
        ...(lead.leadStatus === "acquis"
          ? [
              getCommercialLeadActionLabel(
                CommercialLeadAction.PlanAppointment,
              ),
            ]
          : []),
      ],
      priorityRank: 10,
    };
  }

  return createReminderPlanningAction(lead);
}
