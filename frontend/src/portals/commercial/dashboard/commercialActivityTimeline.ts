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

function normalizeBusinessText(value?: string): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

function statusTransitionToMilestone(
  interaction: CommercialLead["interactions"][number],
  context: string[],
): LeadActivity | null {
  const transition = normalizeBusinessText(interaction.content);
  const common = {
    id: `interaction-${interaction.id}`,
    type: "milestone" as const,
    createdAt: interaction.createdAt,
    metadata: context.length > 0 ? context : undefined,
  };

  switch (transition) {
    case "nouveau - en_qualification":
      return {
        ...common,
        title: "Lead pris en charge",
        description: "Le suivi commercial de ce contact a commencé.",
      };
    case "en_qualification - devis_a_envoyer":
      return {
        ...common,
        title: "Besoin client qualifié",
        description:
          "Les informations nécessaires à la proposition ont été recueillies.",
      };
    case "a_recontacter - devis_a_envoyer":
    case "a_repondu - devis_a_envoyer":
      return {
        ...common,
        title: "Nouveau devis à préparer",
        description: "Une nouvelle proposition commerciale est attendue.",
      };
    case "devis_a_envoyer - devis_envoye":
      return {
        ...common,
        title: "Devis envoyé au client",
        description:
          "La proposition commerciale a été transmise au destinataire.",
      };
    case "a_repondu - acquis":
      return {
        ...common,
        title: "Client acquis",
        description: "L’opportunité commerciale a été remportée.",
      };
    case "en_qualification - perdu":
    case "a_recontacter - perdu":
    case "a_repondu - perdu":
    case "a_relancer - perdu":
      return {
        ...common,
        title: "Opportunité clôturée",
        description: "Le suivi commercial a été terminé sans conversion.",
      };
    default:
      // Les transitions purement techniques (relance, déplacement automatique,
      // réponse déjà représentée par une interaction dédiée…) n'apportent rien
      // à la lecture de la carte.
      return null;
  }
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
        recordingUrl: interaction.recordingUrl,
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
    case "reponse_devis": {
      const content = interaction.content?.trim();
      const normalizedContent = normalizeBusinessText(content);

      if (
        normalizedContent.includes("accepte le devis") ||
        normalizedContent.includes("signe le devis")
      ) {
        return {
          id: `interaction-${interaction.id}`,
          type: "quote",
          title: "Devis accepté par le client",
          description:
            content || "L’acceptation du devis par le client a été enregistrée.",
          createdAt: interaction.createdAt,
          metadata: ["Acceptation enregistrée", ...context],
        };
      }

      if (normalizedContent.includes("refuse le devis")) {
        return {
          id: `interaction-${interaction.id}`,
          type: "quote",
          title: "Devis refusé par le client",
          description: content || "Le client a refusé la proposition.",
          createdAt: interaction.createdAt,
          metadata: context.length > 0 ? context : undefined,
        };
      }

      return {
        id: `interaction-${interaction.id}`,
        type: "message",
        title: "Réponse du client au devis",
        description: content || "Une réponse a été reçue pour le devis.",
        createdAt: interaction.createdAt,
        metadata: context.length > 0 ? context : undefined,
      };
    }
    case "paiement":
      return {
        id: `interaction-${interaction.id}`,
        type: "payment",
        title: "Paiement reçu enregistré",
        description:
          interaction.content?.trim() || "Un règlement du devis a été enregistré.",
        createdAt: interaction.createdAt,
        metadata: ["Saisie manuelle", ...context],
      };
    case "changement_statut":
      return statusTransitionToMilestone(interaction, context);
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
