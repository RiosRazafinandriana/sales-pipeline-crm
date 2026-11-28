import type {
  AppointmentType,
  CallCommunicationStatus,
  CommercialLead,
  LeadInteraction,
} from "./commercialDashboard.types";

const CALL_OUTCOMES = new Set<CallCommunicationStatus>([
  "a_repondu",
  "nrp",
  "messagerie",
  "non_attribué",
]);

const APPOINTMENT_TYPES = new Set([
  "rdv",
  "rdv_closing",
  "rdv_decouverte",
]);

const INACTIVE_APPOINTMENT_STATUSES = new Set([
  "annule",
  "annulee",
  "effectue",
  "effectuee",
  "absent",
  "cancelled",
  "canceled",
  "completed",
  "no_show",
]);

export function normalizeCommercialValue(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .replace(/[\s-]+/g, "_");
}

function dateTimestamp(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? undefined : timestamp;
}

function newestFirst(left: LeadInteraction, right: LeadInteraction): number {
  return (dateTimestamp(right.createdAt) ?? 0) - (dateTimestamp(left.createdAt) ?? 0);
}

function appointmentTypeFromValue(value: unknown): AppointmentType | undefined {
  const normalized = normalizeCommercialValue(value);
  if (normalized.includes("closing")) return "rdv_closing";
  if (normalized.includes("decouverte")) return "rdv_decouverte";
  if (normalized.includes("rdv") || normalized.includes("rendez_vous")) {
    return "rdv";
  }
  return undefined;
}

export function normalizeCallOutcome(
  value: unknown,
): CallCommunicationStatus | undefined {
  const normalized = normalizeCommercialValue(value);
  if (!normalized) return undefined;
  const canonical = normalized === "non_attribue" ? "non_attribué" : normalized;
  return CALL_OUTCOMES.has(canonical as CallCommunicationStatus)
    ? (canonical as CallCommunicationStatus)
    : undefined;
}

export function getLatestInteraction(
  lead: CommercialLead,
  type: string,
): LeadInteraction | undefined {
  return lead.interactions
    .filter((interaction) => interaction.type === type)
    .sort(newestFirst)[0];
}

export function getLatestCall(lead: CommercialLead): LeadInteraction | undefined {
  return getLatestInteraction(lead, "appel");
}

export function getLatestReminder(
  lead: CommercialLead,
): LeadInteraction | undefined {
  return getLatestReminderFromInteractions(lead.interactions);
}

export function getLatestReminderFromInteractions(
  interactions: LeadInteraction[],
): LeadInteraction | undefined {
  return interactions
    .filter(
      (interaction) =>
        interaction.type === "rappel" &&
        dateTimestamp(interaction.plannedAt) !== undefined,
    )
    .sort(newestFirst)[0];
}

export function getLatestAppointmentFromInteractions(
  interactions: LeadInteraction[],
): LeadInteraction | undefined {
  return interactions
    .filter((interaction) => {
      const type = normalizeCommercialValue(interaction.type);
      const status = normalizeCommercialValue(interaction.communicationStatus);
      return (
        APPOINTMENT_TYPES.has(type) &&
        dateTimestamp(interaction.plannedAt) !== undefined &&
        !INACTIVE_APPOINTMENT_STATUSES.has(status)
      );
    })
    .sort(newestFirst)[0];
}

export function getCurrentReminder(
  lead: CommercialLead,
): LeadInteraction | undefined {
  if (lead.leadStatus !== "a_recontacter") return undefined;
  return getLatestReminder(lead);
}

export function getAppointmentType(
  lead: CommercialLead,
): AppointmentType | undefined {
  const interactionType = appointmentTypeFromValue(
    getLatestAppointmentFromInteractions(lead.interactions)?.type,
  );
  if (interactionType) return interactionType;

  for (const key of [
    "appointment_type",
    "type_rdv",
    "prochaine_action",
    "next_action",
  ]) {
    const configuredType = appointmentTypeFromValue(lead.customFields[key]);
    if (configuredType) return configuredType;
  }

  return undefined;
}

export function getAppointmentContextLabel(lead: CommercialLead): string {
  const appointmentType = getAppointmentType(lead);
  if (appointmentType === "rdv_closing") return "RDV closing";
  if (appointmentType === "rdv_decouverte") return "RDV découverte";
  return lead.appointmentAt ? "RDV planifié" : "Rendez-vous à préparer";
}

export function mergeLeadInteractions(
  lead: CommercialLead,
  interactions: LeadInteraction[],
): CommercialLead {
  const latestReminder = getLatestReminderFromInteractions(interactions);
  const latestAppointment = getLatestAppointmentFromInteractions(interactions);

  return {
    ...lead,
    interactions,
    callCount: interactions.filter((interaction) => interaction.type === "appel")
      .length,
    messageCount: interactions.filter(
      (interaction) => interaction.type === "message",
    ).length,
    reminderAt:
      lead.leadStatus === "a_recontacter"
        ? latestReminder?.plannedAt
        : undefined,
    appointmentAt: latestAppointment?.plannedAt,
    hasCallSummary: interactions.some(
      (interaction) => interaction.type === "appel" && Boolean(interaction.content),
    ),
  };
}

export function getLeadCallOutcome(
  lead: CommercialLead,
): CallCommunicationStatus | undefined {
  const persistedOutcome = normalizeCallOutcome(
    getLatestCall(lead)?.communicationStatus,
  );
  if (persistedOutcome) return persistedOutcome;

  return normalizeCallOutcome(
    lead.customFields.statut_communication ??
      lead.customFields.communication_status ??
      lead.customFields.dernier_statut_appel,
  );
}

export function getCallOutcomeLabel(
  outcome: CallCommunicationStatus | undefined,
): string {
  switch (outcome) {
    case "a_repondu":
      return "A répondu";
    case "nrp":
      return "NRP";
    case "messagerie":
      return "Messagerie";
    case "non_attribué":
      return "Numéro non attribué";
    default:
      return "Résultat non renseigné";
  }
}

export function getCallContextLabel(lead: CommercialLead): string {
  const outcome = getLeadCallOutcome(lead);

  if (lead.leadStatus === "en_qualification") {
    if (outcome === "nrp") return "Dernier appel : NRP";
    if (outcome === "messagerie") return "Dernier appel : messagerie";
    if (outcome === "a_repondu") return "Qualification à poursuivre";
    return "Premier contact à effectuer";
  }

  if (lead.leadStatus !== "a_recontacter") return "Rappel à planifier";

  const reminderAt =
    getCurrentReminder(lead)?.plannedAt ??
    (dateTimestamp(lead.reminderAt) !== undefined ? lead.reminderAt : undefined);
  if (!reminderAt) return "Rappel à planifier";
  if (outcome === "a_repondu") return "Rappel demandé";
  if (outcome === "nrp") return "Rappel après NRP";
  if (outcome === "messagerie") return "Rappel après messagerie";
  return "Rappel planifié";
}
