import type { CommercialLead, LeadBadge } from "./commercialDashboard.types";
import { getLeadCallOutcome } from "./commercialInteractionModel";

const COLORS = {
  red: "#f05d68",
  amber: "#e8ad24",
  blue: "#4ea1ff",
  cyan: "#38c6d9",
  green: "#24a98d",
  purple: "#a875ff",
  gray: "#7c8580",
} as const;

function customString(lead: CommercialLead, ...keys: string[]): string {
  for (const key of keys) {
    const value = lead.customFields[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function customNumber(lead: CommercialLead, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = lead.customFields[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function appointmentBadge(lead: CommercialLead): LeadBadge | null {
  const appointmentType = customString(
    lead,
    "appointment_type",
    "type_rdv",
    "prochaine_action",
    "next_action",
  ).toLocaleLowerCase("fr");

  if (
    appointmentType.includes("rdv_closing") ||
    appointmentType.includes("closing")
  ) {
    return {
      id: "system-rdv-closing",
      label: "RDV closing",
      color: COLORS.green,
      source: "system",
      description: "Rendez-vous de décision ou de signature planifié.",
    };
  }

  if (
    appointmentType.includes("rdv_decouverte") ||
    appointmentType.includes("découverte") ||
    appointmentType.includes("decouverte")
  ) {
    return {
      id: "system-rdv-discovery",
      label: "RDV découverte",
      color: COLORS.blue,
      source: "system",
      description: "Premier rendez-vous de compréhension du besoin.",
    };
  }

  if (
    lead.appointmentAt ||
    appointmentType === "rdv" ||
    appointmentType.includes("rendez-vous")
  ) {
    return {
      id: "system-rdv-upcoming",
      label: "RDV à venir",
      color: COLORS.cyan,
      source: "system",
      description: "Rendez-vous commercial planifié.",
    };
  }

  return null;
}

export function buildSystemBadges(
  lead: CommercialLead,
): LeadBadge[] {
  const badges: LeadBadge[] = [];
  const communicationStatus = getLeadCallOutcome(lead);
  const appointment = appointmentBadge(lead);

  if (lead.leadStatus === "a_recontacter" && communicationStatus === "nrp") {
    const attempts =
      customNumber(lead, "nrp_attempts", "tentatives_nrp") ?? null;

    badges.push({
      id: "system-nrp",
      label: attempts ? `NRP ${attempts}×` : "NRP",
      color: COLORS.red,
      source: "system",
      description: attempts
        ? `${attempts} tentative${attempts > 1 ? "s" : ""} sans réponse.`
        : "Tentative sans réponse.",
    });
  }

  if (communicationStatus === "messagerie") {
    badges.push({
      id: "system-voicemail",
      label: "Messagerie",
      color: COLORS.purple,
      source: "system",
      description: "La dernière tentative a abouti sur la messagerie.",
    });
  }

  if (
    lead.leadStatus === "a_recontacter" &&
    communicationStatus === "a_repondu"
  ) {
    badges.push({
      id: "system-answered-reminder",
      label: "Rappel demandé",
      color: COLORS.amber,
      source: "system",
      description: "Le prospect a répondu et souhaite être rappelé.",
    });
  }

  if (
    !lead.phone ||
    communicationStatus === "non_attribué"
  ) {
    badges.push({
      id: "system-invalid-phone",
      label: "Numéro non attribué",
      color: COLORS.red,
      source: "system",
      description: "Les coordonnées téléphoniques doivent être vérifiées.",
    });
  }

  if (appointment) badges.push(appointment);

  if (lead.leadStatus === "a_repondu") {
    badges.push({
      id: "system-response",
      label: "Réponse reçue",
      color: COLORS.green,
      source: "system",
      description: "Une réponse client doit être traitée.",
    });
  }

  return badges;
}

export const CUSTOM_BADGE_COLORS = [
  "#24a98d",
  "#4ea1ff",
  "#a875ff",
  "#e8ad24",
  "#f05d68",
  "#38c6d9",
  "#7c8580",
  "#ec6fb1",
];
