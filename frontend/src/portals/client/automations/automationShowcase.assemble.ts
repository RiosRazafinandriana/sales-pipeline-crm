/**
 * Assemblage d'une automatisation présentable à partir de deux sources qui ne
 * se recouvrent pas : les chiffres, qui viennent de `/api/automations`, et la
 * présentation, qui vient du catalogue éditorial.
 *
 * Fonction pure, sans hook ni requête : c'est ici que vit tout le formatage
 * français, l'API ne renvoyant que des nombres.
 */

import type { AutomationDayResponse } from "@/entities/automation/model/automation.types";

import { presentationFor } from "./automationShowcase.catalog";
import { formatDayLabel, todayIn } from "./automationShowcase.dates";
import type { AutomationShowcase } from "./automationShowcase.types";

const COUNT_FORMATTER = new Intl.NumberFormat("fr-FR");
const DECIMAL_FORMATTER = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Marque d'absence de valeur. Un « 0 » mentirait, il n'y a pas eu d'exécution. */
const EMPTY_VALUE = "—";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Durée lisible : en millisecondes tant qu'on est sous la seconde, en secondes
 * au-delà. Afficher « 0,2 s » pour 150 ms ferait perdre la seule information
 * intéressante d'un scénario rapide.
 */
function formatDuration(milliseconds: number): string {
  if (milliseconds <= 0) return EMPTY_VALUE;
  if (milliseconds < 1000) return `${COUNT_FORMATTER.format(milliseconds)} ms`;

  return `${DECIMAL_FORMATTER.format(milliseconds / 1000)} s`;
}

/**
 * Heure locale « 20:50 » d'un instant.
 *
 * `format()` est inutilisable ici : en locale française il rend « 20 h 50 »,
 * qui n'entre pas dans les gabarits compacts de la scène. `formatToParts`
 * isole chaque champ quelle que soit la décoration.
 */
function formatTime(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  }).formatToParts(new Date(iso));

  const valueOf = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${valueOf("hour")}:${valueOf("minute")}`;
}

export function assembleShowcase(day: AutomationDayResponse): AutomationShowcase {
  const presentation = presentationFor(day.name);
  const { totals, slots } = day;
  const timeZone = day.day.timeZone;

  const dayLabel = formatDayLabel(day.day.date, todayIn(timeZone));
  const durationLabel = formatDuration(totals.averageDurationMs);
  const lastEntry = day.lastEntryAt
    ? formatTime(day.lastEntryAt, timeZone)
    : EMPTY_VALUE;

  /*
   * La tranche « en cours » est la dernière tranche non vide, et non la tranche
   * de l'heure courante : sur une journée passée, comme sur une journée creuse,
   * une tranche vide n'aurait rien à montrer.
   */
  const lastFilled = [...slots].reverse().find((slot) => slot.executions > 0);

  return {
    id: day.scenarioId,
    name: day.name,
    summary: presentation.summary,
    // La description saisie côté Make ne sert qu'aux scénarios non catalogués :
    // pour les autres, elle écraserait une description rédigée pour la page.
    description:
      presentation.isDefault && day.description
        ? day.description
        : presentation.description,
    status: day.status,
    trigger: presentation.trigger,
    scenarioName: day.name,
    accent: presentation.accent,
    outputKind: presentation.outputKind,
    graph: presentation.graph,
    metrics: [
      {
        id: presentation.sourceMetric.id,
        label: `${presentation.sourceMetric.label} ${dayLabel}`,
        value: COUNT_FORMATTER.format(totals.executions),
      },
      {
        id: presentation.rateMetric.id,
        label: presentation.rateMetric.label,
        value:
          totals.executions === 0
            ? EMPTY_VALUE
            : `${DECIMAL_FORMATTER.format(totals.successRate)} %`,
        tone: "success",
      },
      { id: "duration", label: "Durée moyenne", value: durationLabel },
      {
        id: presentation.outputMetric.id,
        label: presentation.outputMetric.label,
        value: COUNT_FORMATTER.format(totals.succeeded),
      },
    ],
    pipelineInsights: {
      sourceTotal: totals.executions,
      sourcePeriod: dayLabel,
      lastEntryAt: lastEntry,
      day: { date: day.day.date, timeZone },
      slots: slots.map((slot) => ({
        startHour: slot.startHour,
        count: slot.executions,
        catchUp: slot.catchUp,
      })),
      catchUpTotal: totals.catchUpExecutions,
      processingBatchLabel: lastFilled
        ? `Tranche ${pad(lastFilled.startHour)}-${pad(lastFilled.startHour + 2)}`
        : "Aucune exécution",
      processingCount: lastFilled?.executions ?? 0,
      processingDuration: durationLabel,
      processingOperations: `${COUNT_FORMATTER.format(totals.averageOperations)} opérations`,
      outputTotal: totals.succeeded,
      outputRate:
        totals.executions === 0
          ? EMPTY_VALUE
          : `${DECIMAL_FORMATTER.format(totals.successRate)} %`,
      lastOutputAt: lastEntry,
    },
  };
}
