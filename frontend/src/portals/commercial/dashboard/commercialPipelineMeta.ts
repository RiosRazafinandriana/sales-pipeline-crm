import type { FollowUpTask } from "@/features/follow-ups/model/follow-up.types";
import { getLeadFollowUpSummary } from "@/features/follow-ups/model/follow-up.utils";
import type { CommercialLead, LeadInteraction } from "./commercialDashboard.types";

export type PipelineCardMetaKind = "relative" | "deadline" | "state";

export type PipelineCardMeta = {
  label: string;
  kind: PipelineCardMetaKind;
};

function timestamp(value?: string): number | undefined {
  if (!value) return undefined;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? undefined : parsed;
}

function normalizeBusinessValue(value?: string): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("fr");
}

function latestInteractionDate(
  interactions: LeadInteraction[],
  predicate: (interaction: LeadInteraction) => boolean,
): string | undefined {
  return interactions
    .filter(
      (interaction) =>
        predicate(interaction) && timestamp(interaction.createdAt) !== undefined,
    )
    .sort(
      (left, right) =>
        (timestamp(right.createdAt) ?? 0) - (timestamp(left.createdAt) ?? 0),
    )[0]?.createdAt;
}

function latestTransitionDate(
  lead: CommercialLead,
  targetStatus: CommercialLead["leadStatus"],
): string | undefined {
  const normalizedTarget = normalizeBusinessValue(targetStatus);
  return latestInteractionDate(lead.interactions, (interaction) => {
    if (normalizeBusinessValue(interaction.type) !== "changement_statut") {
      return false;
    }
    const transition = normalizeBusinessValue(interaction.content);
    return transition.split(/\s+-\s+/).at(-1) === normalizedTarget;
  });
}

export function formatRelativeDate(
  prefix: string,
  value: string | undefined,
  now = Date.now(),
  invalidLabel = `${prefix} : date inconnue`,
): string {
  const valueTimestamp = timestamp(value);
  if (valueTimestamp === undefined) return invalidLabel;

  const elapsedMinutes = Math.floor(
    Math.max(0, now - valueTimestamp) / 60_000,
  );
  if (elapsedMinutes < 1) return `${prefix} à l’instant`;
  if (elapsedMinutes < 60) return `${prefix} il y a ${elapsedMinutes} min`;

  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return `${prefix} il y a ${elapsedHours} h`;

  const elapsedDays = Math.floor(elapsedHours / 24);
  return `${prefix} il y a ${elapsedDays} jour${elapsedDays > 1 ? "s" : ""}`;
}

function formatDeadline(
  prefix: string,
  value: string | undefined,
  now: number,
): PipelineCardMeta | undefined {
  const valueTimestamp = timestamp(value);
  if (valueTimestamp === undefined) return undefined;

  const date = new Date(valueTimestamp);
  const reference = new Date(now);
  const time = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(date)
    .replace(":", " h ");

  if (date.toDateString() === reference.toDateString()) {
    return { label: `${prefix} aujourd’hui · ${time}`, kind: "deadline" };
  }

  const day = new Intl.DateTimeFormat("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
  return { label: `${prefix} ${day} · ${time}`, kind: "deadline" };
}

function relativeMeta(
  prefix: string,
  value: string | undefined,
  now: number,
  fallback: string,
): PipelineCardMeta {
  if (timestamp(value) === undefined) return { label: fallback, kind: "state" };
  return { label: formatRelativeDate(prefix, value, now), kind: "relative" };
}

export function buildPipelineCardMeta(
  lead: CommercialLead,
  followUpTasks: FollowUpTask[],
  now = Date.now(),
): PipelineCardMeta {
  switch (lead.leadStatus) {
    case "nouveau":
      return relativeMeta(
        "Reçu",
        lead.createdAt,
        now,
        "Date de réception inconnue",
      );

    case "en_qualification":
      return (
        formatDeadline("RDV", lead.appointmentAt, now) ??
        relativeMeta(
          "Pris en charge",
          latestTransitionDate(lead, "en_qualification"),
          now,
          "Qualification en cours",
        )
      );

    case "devis_a_envoyer":
      return relativeMeta(
        "Devis créé",
        lead.quote?.createdAt,
        now,
        "Devis à préparer",
      );

    case "a_recontacter":
      return (
        formatDeadline("Rappel", lead.reminderAt, now) ?? {
          label: "Rappel à planifier",
          kind: "state",
        }
      );

    case "devis_envoyé":
      return relativeMeta(
        "Envoyé",
        lead.quote?.sentAt ?? latestTransitionDate(lead, "devis_envoyé"),
        now,
        "En attente de réponse",
      );

    case "a_repondu":
      return relativeMeta(
        "Réponse reçue",
        latestInteractionDate(
          lead.interactions,
          (interaction) =>
            normalizeBusinessValue(interaction.type) === "reponse_devis",
        ) ?? latestTransitionDate(lead, "a_repondu"),
        now,
        "Réponse à traiter",
      );

    case "a_relancer": {
      const summary = getLeadFollowUpSummary(
        followUpTasks,
        lead.id,
        lead.quote?.id,
      );
      if (summary.pending) {
        return (
          formatDeadline("Relance à valider", summary.pending.scheduledAt, now) ?? {
            label: "Relance à valider",
            kind: "state",
          }
        );
      }
      if (summary.nextScheduled) {
        return (
          formatDeadline(
            "Prochaine relance",
            summary.nextScheduled.scheduledAt,
            now,
          ) ?? { label: "Relance à planifier", kind: "state" }
        );
      }
      return {
        label: summary.cycleComplete
          ? "Cycle de relance terminé"
          : "Aucune relance planifiée",
        kind: "state",
      };
    }

    case "acquis":
      return relativeMeta(
        "Acquis",
        latestTransitionDate(lead, "acquis"),
        now,
        "Affaire acquise",
      );

    case "perdu":
      return relativeMeta(
        "Perdu",
        latestTransitionDate(lead, "perdu"),
        now,
        "Opportunité perdue",
      );
  }
}
