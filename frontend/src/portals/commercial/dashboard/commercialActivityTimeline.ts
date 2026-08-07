import type {
  CommercialLead,
  LeadActivity,
  LeadComment,
} from "./commercialDashboard.types";
import {
  getCallOutcomeLabel,
  normalizeCallOutcome,
} from "./commercialInteractionModel";

function formatPlannedDate(value?: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getInteractionContext(
  interaction: CommercialLead["interactions"][number],
): string[] {
  return [
    ...(interaction.authorName ? [`Par ${interaction.authorName}`] : []),
    ...(interaction.channel
      ? [`Canal : ${interaction.channel.replaceAll("_", " ")}`]
      : []),
  ];
}

function interactionToActivity(
  interaction: CommercialLead["interactions"][number],
): LeadActivity | null {
  const plannedDate = formatPlannedDate(interaction.plannedAt);
  const context = getInteractionContext(interaction);

  switch (interaction.type) {
    case "appel": {
      const outcome = normalizeCallOutcome(interaction.communicationStatus);
      const outcomeLabel = getCallOutcomeLabel(outcome);
      return {
        id: `interaction-${interaction.id}`,
        type: "call",
        title: `Appel effectué · ${outcomeLabel}`,
        description:
          interaction.content?.trim() || "Résultat d’appel enregistré.",
        createdAt: interaction.createdAt,
        metadata: [
          `Résultat : ${outcomeLabel}`,
          ...(typeof interaction.durationSeconds === "number"
            ? [`Durée : ${interaction.durationSeconds} s`]
            : []),
          ...context,
        ],
      };
    }
    case "rappel":
      return {
        id: `interaction-${interaction.id}`,
        type: "reminder",
        title: "Rappel planifié",
        description:
          interaction.content?.trim() ||
          "Une nouvelle prise de contact a été programmée.",
        createdAt: interaction.createdAt,
        metadata: [
          ...(plannedDate ? [`Prévu le ${plannedDate}`] : []),
          ...context,
        ],
      };
    case "message":
      return {
        id: `interaction-${interaction.id}`,
        type: "message",
        title: "Message envoyé",
        description: interaction.content?.trim() || "Message enregistré.",
        createdAt: interaction.createdAt,
        metadata: context.length > 0 ? context : undefined,
      };
    case "relance":
      return {
        id: `interaction-${interaction.id}`,
        type: "message",
        title: "Relance commerciale envoyée",
        description:
          interaction.content?.trim() || "Relance validée et envoyée.",
        createdAt: interaction.createdAt,
        metadata: ["Relance du devis", ...context],
      };
    case "consultation_devis":
      return {
        id: `interaction-${interaction.id}`,
        type: "consultation",
        title: "Devis consulté en ligne",
        description:
          interaction.content?.trim() ||
          "Le client a ouvert le lien public de consultation du devis.",
        createdAt: interaction.createdAt,
        metadata: [
          ...(interaction.quoteId ? ["Consultation sécurisée"] : []),
          ...context,
        ],
      };
    case "changement_statut":
      return {
        id: `interaction-${interaction.id}`,
        type: "status",
        title: "Statut commercial modifié",
        description:
          interaction.content?.trim().replaceAll("_", " ") ||
          "Transition Kanban enregistrée.",
        createdAt: interaction.createdAt,
        metadata: context.length > 0 ? context : undefined,
      };
    case "rdv":
    case "rdv_closing":
    case "rdv_découverte":
    case "rdv_decouverte": {
      const appointmentState = interaction.communicationStatus;
      return {
        id: `interaction-${interaction.id}`,
        type: "appointment",
        title:
          appointmentState === "annulé"
            ? "Rendez-vous annulé"
            : appointmentState === "effectué"
              ? "Rendez-vous effectué"
              : appointmentState === "absent"
                ? "Rendez-vous non honoré"
                : interaction.type === "rdv_closing"
                  ? "RDV closing planifié"
                  : interaction.type === "rdv_découverte" ||
                      interaction.type === "rdv_decouverte"
                    ? "RDV découverte planifié"
                    : "Rendez-vous planifié",
        description:
          interaction.content?.trim() || "Rendez-vous commercial enregistré.",
        createdAt: interaction.createdAt,
        metadata: [
          ...(plannedDate ? [`Prévu le ${plannedDate}`] : []),
          ...(appointmentState ? [`Statut : ${appointmentState}`] : []),
          ...context,
        ],
      };
    }
    default:
      return null;
  }
}

export function buildLeadActivityTimeline(
  lead: CommercialLead,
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

  lead.interactions.forEach((interaction) => {
    const activity = interactionToActivity(interaction);
    if (activity) activities.push(activity);
  });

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
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
  );
}

export function groupActivitiesByPeriod(
  activities: LeadActivity[],
): Array<{ id: string; label: string; activities: LeadActivity[] }> {
  const now = new Date();
  const groups = new Map<string, LeadActivity[]>();

  activities.forEach((activity) => {
    const date = new Date(activity.createdAt);
    const ageInDays = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
    const key = ageInDays <= 0 ? "today" : ageInDays <= 7 ? "week" : "older";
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
