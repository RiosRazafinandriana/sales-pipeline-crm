import type {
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

export function normalizeCallOutcome(
  value: unknown,
): CallCommunicationStatus | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLocaleLowerCase("fr");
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
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() -
        new Date(left.createdAt).getTime(),
    )[0];
}

export function getLatestCall(lead: CommercialLead): LeadInteraction | undefined {
  return getLatestInteraction(lead, "appel");
}

export function getLatestReminder(
  lead: CommercialLead,
): LeadInteraction | undefined {
  return lead.interactions
    .filter(
      (interaction) => interaction.type === "rappel" && interaction.plannedAt,
    )
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() -
        new Date(left.createdAt).getTime(),
    )[0];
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

export function getReminderContext(lead: CommercialLead): string {
  const outcome = getLeadCallOutcome(lead);
  if (outcome === "a_repondu") return "Rappel demandé après échange";
  if (outcome === "nrp") return "Rappel après NRP";
  if (outcome === "messagerie") return "Rappel après messagerie";
  return "Rappel planifié";
}
