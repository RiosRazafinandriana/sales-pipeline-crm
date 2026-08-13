import type {
  CommercialLead,
  LeadBadge,
  LeadInteractionCounts,
} from "./commercialDashboard.types";
import type { FollowUpTask } from "@/features/follow-ups/model/follow-up.types";
import {
  formatFollowUpDay,
  getLeadFollowUpSummary,
} from "@/features/follow-ups/model/follow-up.utils";
import {
  getLatestReminder,
  getLeadCallOutcome,
  normalizeCallOutcome,
} from "./commercialInteractionModel";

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

function appointmentBadge(lead: CommercialLead): LeadBadge | null {
  const appointmentInteraction = lead.interactions.find((interaction) =>
    ["rdv", "rdv_closing", "rdv_découverte", "rdv_decouverte"].includes(
      interaction.type,
    ),
  );
  if (
    appointmentInteraction &&
    ["annulé", "effectué", "absent"].includes(
      appointmentInteraction.communicationStatus ?? "",
    )
  ) {
    return null;
  }
  const appointmentType = (
    appointmentInteraction?.type ||
    customString(
      lead,
      "appointment_type",
      "type_rdv",
      "prochaine_action",
      "next_action",
    )
  ).toLocaleLowerCase("fr");
  const dateLabel = appointmentInteraction?.plannedAt
    ? new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(appointmentInteraction.plannedAt))
    : undefined;

  if (
    appointmentType.includes("rdv_closing") ||
    appointmentType.includes("closing")
  ) {
    return {
      id: "system-rdv-closing",
      label: dateLabel ? `Closing · ${dateLabel}` : "RDV closing",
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
      label: dateLabel ? `Découverte · ${dateLabel}` : "RDV découverte",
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
      label: dateLabel ? `RDV · ${dateLabel}` : "RDV à venir",
      color: COLORS.cyan,
      source: "system",
      description: "Rendez-vous commercial planifié.",
    };
  }

  return null;
}

function countCallOutcomes(lead: CommercialLead): LeadInteractionCounts {
  return lead.interactions.reduce<LeadInteractionCounts>(
    (counts, interaction) => {
      if (interaction.type !== "appel") return counts;
      const outcome = normalizeCallOutcome(interaction.communicationStatus);
      if (outcome === "nrp") counts.nrp += 1;
      if (outcome === "messagerie") counts.messagerie += 1;
      return counts;
    },
    { nrp: 0, messagerie: 0 },
  );
}

function reminderBadge(lead: CommercialLead): LeadBadge | null {
  if (lead.leadStatus !== "a_recontacter") return null;
  const reminderAt = getLatestReminder(lead)?.plannedAt ?? lead.reminderAt;
  if (!reminderAt) return null;

  const reminderDate = new Date(reminderAt);
  if (Number.isNaN(reminderDate.getTime())) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const reminderDay = new Date(
    reminderDate.getFullYear(),
    reminderDate.getMonth(),
    reminderDate.getDate(),
  );
  const dayDifference = Math.round(
    (reminderDay.getTime() - today.getTime()) / 86_400_000,
  );
  const outcome = getLeadCallOutcome(lead);
  const formattedDate = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(reminderDate);

  return {
    id: "system-reminder-due",
    label:
      dayDifference < 0
        ? "Rappel en retard"
        : dayDifference === 0
          ? "Rappel aujourd’hui"
          : outcome === "a_repondu"
            ? "Rappel demandé"
            : `Rappel ${new Intl.DateTimeFormat("fr-FR", {
                day: "numeric",
                month: "short",
              }).format(reminderDate)}`,
    color:
      dayDifference < 0
        ? COLORS.red
        : dayDifference === 0
          ? COLORS.amber
          : COLORS.cyan,
    source: "system",
    description: `Rappel programmé le ${formattedDate}.`,
  };
}

function quoteConsultationBadge(lead: CommercialLead): LeadBadge | null {
  const consultation = lead.interactions.find(
    (interaction) => interaction.type === "consultation_devis",
  );
  if (!consultation) return null;

  const viewedAt = new Date(consultation.createdAt);
  const viewedAtLabel = Number.isNaN(viewedAt.getTime())
    ? undefined
    : new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(viewedAt);

  return {
    id: "system-quote-viewed",
    label: "Devis consulté",
    color: COLORS.green,
    source: "system",
    description: viewedAtLabel
      ? `Le client a consulté le devis en ligne le ${viewedAtLabel}.`
      : "Le client a consulté le devis en ligne.",
  };
}

function quoteSignedBadge(lead: CommercialLead): LeadBadge | null {
  const signature = lead.interactions.find((interaction) => {
    if (interaction.type !== "reponse_devis") return false;
    const content = (interaction.content ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("fr");
    return content.includes("signe le devis");
  });
  const quoteStatus = (lead.quote?.status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");

  if (!signature && quoteStatus !== "signe") return null;

  const signedAt = signature ? new Date(signature.createdAt) : null;
  const signedAtLabel =
    signedAt && !Number.isNaN(signedAt.getTime())
      ? new Intl.DateTimeFormat("fr-FR", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }).format(signedAt)
      : undefined;
  const quoteLabel = lead.quote?.number ? ` ${lead.quote.number}` : "";

  return {
    id: "system-quote-signed",
    label: "Devis signé",
    color: COLORS.green,
    source: "system",
    description: signedAtLabel
      ? `Le devis${quoteLabel} a été signé par le client le ${signedAtLabel}.`
      : `Le devis${quoteLabel} a été signé par le client.`,
  };
}

function quotePaymentBadge(lead: CommercialLead): LeadBadge | null {
  if (!lead.quote) return null;
  const paymentStatus = lead.quote.paymentStatus ?? "unpaid";
  const quoteStatus = (lead.quote.status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
  if (paymentStatus === "paid" || quoteStatus === "paye") {
    return {
      id: "system-quote-paid",
      label: "Paiement reçu",
      color: COLORS.green,
      source: "system",
      description: "Le devis est intégralement réglé.",
    };
  }
  if (paymentStatus === "partial") {
    const remaining = Math.max(
      0,
      (lead.quote.amountTtc ?? 0) - (lead.quote.paidAmount ?? 0),
    );
    return {
      id: "system-quote-partial-payment",
      label: "Paiement partiel",
      color: COLORS.amber,
      source: "system",
      description: `Reste à enregistrer : ${new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: lead.quote.currency,
      }).format(remaining)}.`,
    };
  }
  if (quoteStatus === "signe") {
    return {
      id: "system-payment-due",
      label: "Paiement à suivre",
      color: COLORS.cyan,
      source: "system",
      description: "Le devis est signé et aucun règlement n'est encore enregistré.",
    };
  }
  return null;
}

export function buildFollowUpTaskBadges(
  lead: CommercialLead,
  tasks: FollowUpTask[],
): LeadBadge[] {
  const summary = getLeadFollowUpSummary(tasks, lead.id, lead.quote?.id);
  const badges: LeadBadge[] = [];

  if (summary.pending) {
    const day = formatFollowUpDay(summary.pending.delayDays);
    badges.push({
      id: `follow-up-pending-${summary.pending.id}`,
      label: `Relance ${day} à valider`,
      color: COLORS.amber,
      source: "system",
      description: `${summary.pending.stepLabel} nécessite une validation avant envoi.`,
    });
  }

  if (summary.nextScheduled) {
    const day = formatFollowUpDay(summary.nextScheduled.delayDays);
    const date = new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(summary.nextScheduled.scheduledAt));
    badges.push({
      id: `follow-up-scheduled-${summary.nextScheduled.id}`,
      label: `Relance ${day} prévue`,
      color: COLORS.cyan,
      source: "system",
      description: `Prochaine validation prévue le ${date}.`,
    });
  }

  if (lead.leadStatus === "a_relancer" && summary.cycleComplete) {
    badges.push({
      id: "follow-up-cycle-complete",
      label: "Cycle terminé sans réponse",
      color: COLORS.red,
      source: "system",
      description:
        "Toutes les étapes sont terminées. Une décision commerciale reste nécessaire.",
    });
  }

  summary.sent.forEach((task) => {
    const day = formatFollowUpDay(task.delayDays);
    badges.push({
      id: `follow-up-sent-${task.id}`,
      label: `Relance ${day} envoyée`,
      color: COLORS.green,
      source: "system",
      description: `${task.stepLabel} a été validée et envoyée.`,
    });
  });

  return badges;
}

export function buildSystemBadges(
  lead: CommercialLead,
  callCounts?: LeadInteractionCounts,
): LeadBadge[] {
  const badges: LeadBadge[] = [];
  const communicationStatus = getLeadCallOutcome(lead);
  const appointment = appointmentBadge(lead);
  const reminder = reminderBadge(lead);
  const quoteConsultation = quoteConsultationBadge(lead);
  const quoteSigned = quoteSignedBadge(lead);
  const quotePayment = quotePaymentBadge(lead);
  const counts = callCounts ?? countCallOutcomes(lead);

  // Le résultat commercial le plus important reste toujours visible parmi les
  // deux badges affichés sur la carte compacte.
  if (quoteSigned) badges.push(quoteSigned);
  if (quotePayment) badges.push(quotePayment);

  if (counts.nrp > 0) {
    badges.push({
      id: "system-nrp",
      label: `NRP ${counts.nrp}×`,
      color: COLORS.red,
      source: "system",
      description: `${counts.nrp} tentative${counts.nrp > 1 ? "s" : ""} sans réponse dans l’historique.`,
    });
  }

  if (counts.messagerie > 0) {
    badges.push({
      id: "system-voicemail",
      label: `Messagerie ${counts.messagerie}×`,
      color: COLORS.purple,
      source: "system",
      description: `${counts.messagerie} appel${counts.messagerie > 1 ? "s ont" : " a"} abouti sur la messagerie.`,
    });
  }

  if (!lead.phone || communicationStatus === "non_attribué") {
    badges.push({
      id: "system-invalid-phone",
      label: "Numéro non attribué",
      color: COLORS.red,
      source: "system",
      description: "Les coordonnées téléphoniques doivent être vérifiées.",
    });
  }

  if (reminder) badges.push(reminder);
  if (appointment) badges.push(appointment);
  if (quoteConsultation) badges.push(quoteConsultation);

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
