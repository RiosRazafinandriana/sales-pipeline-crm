import type {
  CommercialAction,
  CommercialLead,
  LeadActivity,
  LeadComment,
} from "./commercialDashboard.types";

function shiftedDate(base: string, hours: number): string {
  const value = new Date(base);
  if (Number.isNaN(value.getTime())) return new Date().toISOString();
  value.setHours(value.getHours() + hours);
  return value.toISOString();
}

function recentDate(hoursAgo: number): string {
  const value = new Date();
  value.setHours(value.getHours() - hoursAgo);
  return value.toISOString();
}

export function buildLeadActivityTimeline(
  lead: CommercialLead,
  action: CommercialAction | null,
  comments: LeadComment[],
): LeadActivity[] {
  const activities: LeadActivity[] = [
    {
      id: `${lead.id}-created`,
      type: "lead",
      title: "Lead créé",
      description: `Nouveau contact reçu depuis ${lead.source}.`,
      createdAt: lead.createdAt,
      metadata: [`Score initial : ${lead.score}/100`],
    },
  ];

  if (
    lead.callCount > 0 ||
    lead.leadStatus === "en_qualification" ||
    lead.leadStatus === "a_recontacter"
  ) {
    const isNrp = lead.leadStatus === "a_recontacter";
    activities.push({
      id: `${lead.id}-call`,
      type: "call",
      title: isNrp ? "Appel effectué · NRP" : "Appel effectué · A répondu",
      description: isNrp
        ? "Le prospect n’a pas répondu. Une nouvelle tentative a été programmée."
        : "Le besoin a été qualifié avec le prospect.",
      createdAt: recentDate(28),
      metadata: isNrp
        ? [
            `Tentative ${action?.nrpAttempt ?? 1}/${action?.nrpLimit ?? 5}`,
            "Résultat : NRP",
          ]
        : ["Résultat : a répondu", "Durée : 8 min"],
    });
  }

  const communicationStatus = String(
    lead.customFields.statut_communication ??
      lead.customFields.communication_status ??
      "",
  );

  if (communicationStatus === "messagerie") {
    activities.push({
      id: `${lead.id}-voicemail`,
      type: "message",
      title: "Messagerie vocale",
      description: "Le dernier appel a abouti sur la messagerie du prospect.",
      createdAt: recentDate(22),
      metadata: ["Rappel recommandé"],
    });
  }

  if (lead.quote) {
    activities.push({
      id: `${lead.id}-quote-created`,
      type: "quote",
      title: `Devis ${lead.quote.number} créé`,
      description: "La proposition commerciale a été préparée.",
      createdAt: lead.quote.createdAt,
      metadata: [
        `Statut : ${lead.quote.status}`,
        ...(lead.quote.amountTtc
          ? [
              new Intl.NumberFormat("fr-FR", {
                style: "currency",
                currency: lead.quote.currency,
              }).format(lead.quote.amountTtc),
            ]
          : []),
      ],
    });

    if (
      lead.leadStatus === "devis_envoyé" ||
      lead.leadStatus === "a_relancer" ||
      lead.leadStatus === "a_repondu" ||
      lead.leadStatus === "acquis"
    ) {
      activities.push({
        id: `${lead.id}-quote-sent`,
        type: "message",
        title: "Devis envoyé",
        description: `${lead.quote.number} a été envoyé par e-mail au prospect.`,
        createdAt: shiftedDate(lead.quote.createdAt, 3),
        metadata: ["Canal : Gmail", "Statut : envoyé"],
      });
    }
  }

  if (lead.appointmentAt) {
    const appointmentType = String(
      lead.customFields.appointment_type ??
        lead.customFields.type_rdv ??
        "rdv",
    );
    activities.push({
      id: `${lead.id}-appointment`,
      type: "appointment",
      title:
        appointmentType === "rdv_closing"
          ? "RDV closing planifié"
          : appointmentType === "rdv_decouverte"
            ? "RDV découverte planifié"
            : "Rendez-vous planifié",
      description: "Une échéance a été ajoutée dans Mes actions.",
      createdAt: recentDate(4),
      metadata: [
        new Intl.DateTimeFormat("fr-FR", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(lead.appointmentAt)),
      ],
    });
  }

  if (lead.leadStatus === "a_relancer") {
    activities.push({
      id: `${lead.id}-follow-up`,
      type: "reminder",
      title: "Relance préparée automatiquement",
      description: "La relance attend la validation d’un commercial.",
      createdAt: recentDate(2),
      metadata: [
        String(lead.customFields.type_relance ?? "J+3"),
        "Validation humaine requise",
      ],
    });
  }

  if (lead.leadStatus === "a_repondu") {
    activities.push({
      id: `${lead.id}-response`,
      type: "message",
      title: "Réponse client reçue",
      description:
        "Le prospect souhaite avancer et échanger sur les dernières modalités.",
      createdAt: recentDate(1),
      metadata: ["À traiter"],
    });
  }

  comments.forEach((comment) => {
    activities.push({
      id: `comment-${comment.id}`,
      type: "comment",
      title: `Commentaire de ${comment.authorName}`,
      description: comment.content,
      createdAt: comment.createdAt,
    });
  });

  return activities.sort(
    (left, right) =>
      new Date(right.createdAt).getTime() -
      new Date(left.createdAt).getTime(),
  );
}

export function groupActivitiesByPeriod(
  activities: LeadActivity[],
): Array<{ id: string; label: string; activities: LeadActivity[] }> {
  const now = new Date();
  const groups = new Map<string, LeadActivity[]>();

  activities.forEach((activity) => {
    const date = new Date(activity.createdAt);
    const ageInDays = Math.floor(
      (now.getTime() - date.getTime()) / 86_400_000,
    );
    const key =
      ageInDays <= 0 ? "today" : ageInDays <= 7 ? "week" : "older";
    groups.set(key, [...(groups.get(key) ?? []), activity]);
  });

  return [
    { id: "today", label: "Aujourd’hui" },
    { id: "week", label: "Cette semaine" },
    { id: "older", label: "Plus ancien" },
  ]
    .map((group) => ({
      ...group,
      activities: groups.get(group.id) ?? [],
    }))
    .filter((group) => group.activities.length > 0);
}
