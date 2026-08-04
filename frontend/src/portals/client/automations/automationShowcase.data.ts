/**
 * Données de démonstration des automatisations du portail client.
 *
 * ATTENTION : aucun composant ne doit importer ce fichier directement.
 * Tout passe par `automationShowcase.source.ts`, qui est le point unique à
 * modifier le jour où l'API réelle sera disponible. Ce fichier disparaîtra
 * alors entièrement.
 *
 * Les `scenarioName` correspondent aux noms réels des scénarios Make : les
 * conserver exacts rendra la jointure avec /api/automation-metrics gratuite.
 *
 * Chaque journée est FABRIQUÉE à la demande à partir d'un rythme type, jamais
 * stockée : trente journées écrites à la main seraient trente occasions de
 * casser l'invariant qui lie le total, les tranches et le taux de réussite. Le
 * tirage est déterministe, une même date rend donc toujours les mêmes volumes,
 * sans quoi comparer deux consultations n'aurait aucun sens.
 */

import {
  formatDayLabel,
  todayIn,
  utcOffsetOf,
  weekdayOf,
  type IsoDay,
} from "./automationShowcase.dates";
import type {
  AutomationGraphNode,
  AutomationMetric,
  AutomationPipelineBatch,
  AutomationShowcase,
} from "./automationShowcase.types";

/** Fuseau de référence des automatisations de démonstration. */
export const SHOWCASE_TIME_ZONE = "Europe/Paris";

/** Profondeur de l'historique consultable, jour courant inclus. */
export const SHOWCASE_HISTORY_DAYS = 30;

/** Fabrique les nœuds anonymes d'une couche cachée. */
function hiddenNodes(layerId: string, count: number): AutomationGraphNode[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${layerId}-${index}`,
  }));
}

/** Arrivée type d'une journée : heure locale « HH:MM » et volume de référence. */
type RhythmEntry = { time: string; base: number };

type ShowcaseTemplate = {
  /** Identité et structure : tout ce qui ne dépend pas de la journée. */
  identity: Omit<AutomationShowcase, "metrics" | "pipelineInsights">;
  /** Trié du plus ancien au plus récent. */
  rhythm: RhythmEntry[];
  /** Taux de réussite haut de fourchette, dégradé jour par jour. */
  bestRate: number;
  /** Durée de traitement plancher d'un lot, en secondes. */
  baseDuration: number;
  /** Métrique de taux : son libellé diffère d'une automatisation à l'autre. */
  rateMetric: { id: string; label: string };
  /** Métrique de volume sortant. */
  outputMetric: { id: string; label: string };
};

/**
 * Hachage FNV-1a 32 bits ramené entre 0 et 1.
 *
 * `Math.random` est exclu : le tirage doit être reproductible, faute de quoi
 * les volumes changeraient à chaque rendu et la page deviendrait illisible dès
 * qu'on navigue d'un jour à l'autre. La graine est la clé métier, soit
 * l'automatisation, la date et la tranche concernées.
 */
function seeded(seed: string): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return ((hash >>> 0) % 10000) / 10000;
}

/**
 * Volume relatif d'un jour de la semaine, 0 pour dimanche.
 *
 * Le creux du week-end n'est pas décoratif : sans lui, trente journées se
 * ressembleraient et le sélecteur de date n'aurait rien à montrer.
 */
const WEEKDAY_FACTOR = [0.3, 1, 1.06, 1.02, 0.98, 0.88, 0.42];

const COUNT_FORMATTER = new Intl.NumberFormat("fr-FR");
const DECIMAL_FORMATTER = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function buildBatches(
  template: ShowcaseTemplate,
  day: IsoDay,
): AutomationPipelineBatch[] {
  const { identity, rhythm } = template;
  const offset = utcOffsetOf(day, SHOWCASE_TIME_ZONE);
  const dayFactor =
    WEEKDAY_FACTOR[weekdayOf(day)] * (0.85 + 0.3 * seeded(`${identity.id}:${day}`));

  return rhythm.map(({ time, base }) => {
    const jitter = 0.75 + 0.5 * seeded(`${identity.id}:${day}:${time}`);

    return {
      id: `${identity.id}-${day}-${time.replace(":", "")}`,
      receivedAt: `${day}T${time}:00${offset}`,
      count: Math.max(1, Math.round(base * dayFactor * jitter)),
      status: "success",
    };
  });
}

function buildShowcase(
  template: ShowcaseTemplate,
  day: IsoDay,
): AutomationShowcase {
  const { identity, rhythm, rateMetric, outputMetric } = template;

  const batches = buildBatches(template, day);
  const sourceTotal = batches.reduce((total, item) => total + item.count, 0);

  const rate = template.bestRate - 0.03 * seeded(`${identity.id}:${day}:rate`);
  const outputTotal = Math.round(sourceTotal * rate);

  /*
   * Le taux affiché est RELU du résultat plutôt que du tirage : les deux
   * nombres de la page ne peuvent donc pas se contredire, quel que soit
   * l'arrondi de `outputTotal`.
   */
  const outputRate = `${DECIMAL_FORMATTER.format((outputTotal / sourceTotal) * 100)} %`;

  const durationSeconds =
    template.baseDuration + 0.9 * seeded(`${identity.id}:${day}:duration`);
  const durationLabel = `${DECIMAL_FORMATTER.format(durationSeconds)} s`;

  const lastBatch = batches[batches.length - 1];
  const lastTime = rhythm[rhythm.length - 1].time;
  const slotStart = Math.floor(Number(lastTime.slice(0, 2)) / 2) * 2;

  const dayLabel = formatDayLabel(day, todayIn(SHOWCASE_TIME_ZONE));

  const metrics: AutomationMetric[] = [
    {
      id: "runs",
      label: `Leads reçus ${dayLabel}`,
      value: COUNT_FORMATTER.format(sourceTotal),
    },
    {
      id: rateMetric.id,
      label: rateMetric.label,
      value: outputRate,
      tone: "success",
    },
    { id: "duration", label: "Durée moyenne", value: durationLabel },
    {
      id: outputMetric.id,
      label: outputMetric.label,
      value: COUNT_FORMATTER.format(outputTotal),
    },
  ];

  return {
    ...identity,
    metrics,
    pipelineInsights: {
      sourceTotal,
      sourcePeriod: dayLabel,
      lastEntryAt: lastTime,
      day: { date: day, timeZone: SHOWCASE_TIME_ZONE },
      batches,
      processingBatchLabel: `Tranche ${pad(slotStart)}-${pad(slotStart + 2)}`,
      processingCount: lastBatch.count,
      processingDuration: durationLabel,
      processingThroughput: `${Math.max(1, Math.round(lastBatch.count / durationSeconds))} leads/s`,
      outputTotal,
      outputRate,
      lastOutputAt: lastTime,
    },
  };
}

const qualificationLeads: ShowcaseTemplate = {
  identity: {
    id: "qualification-leads",
    name: "Qualification Leads",
    summary: "Score chaque lead entrant et le range en chaud, tiède ou froid.",
    description:
      "À chaque nouveau lead, l'automatisation croise les informations du formulaire, l'historique de l'entreprise et les signaux d'engagement pour produire un score, puis achemine le lead vers le circuit de traitement adapté.",
    status: "active",
    trigger: "Nouveau lead entrant",
    scenarioName: "Qualification Leads",
    accent: "green",
    outputKind: "database",
    graph: {
      layers: [
        {
          id: "in",
          role: "input",
          title: "Entrée",
          nodes: [
            {
              id: "lead",
              label: "Nouveau lead",
              caption: "Fiche prospect créée",
            },
          ],
        },
        {
          id: "h1",
          role: "hidden",
          title: "Extraction",
          nodes: hiddenNodes("h1", 4),
        },
        {
          id: "h2",
          role: "hidden",
          title: "Pondération",
          nodes: hiddenNodes("h2", 5),
        },
        {
          id: "h3",
          role: "hidden",
          title: "Scoring",
          nodes: hiddenNodes("h3", 4),
        },
        {
          id: "out",
          role: "output",
          title: "Qualification",
          nodes: [
            {
              id: "hot",
              label: "Chaud",
              caption: "Rappel sous 2 h",
              tone: "danger",
            },
            {
              id: "warm",
              label: "Tiède",
              caption: "Séquence de nurturing",
              tone: "warning",
            },
            {
              id: "cold",
              label: "Froid",
              caption: "Newsletter mensuelle",
              tone: "info",
            },
          ],
        },
      ],
    },
  },
  /*
   * La journée est volontairement couverte de bout en bout : sans arrivées le
   * soir, la troisième voie du pipeline resterait vide et le dispositif des
   * trois fenêtres serait invérifiable.
   */
  rhythm: [
    { time: "06:40", base: 14 },
    { time: "07:20", base: 22 },
    { time: "08:15", base: 31 },
    { time: "09:05", base: 27 },
    { time: "09:50", base: 38 },
    { time: "10:30", base: 45 },
    { time: "11:25", base: 33 },
    { time: "12:40", base: 19 },
    { time: "13:30", base: 41 },
    { time: "14:50", base: 36 },
    { time: "16:20", base: 28 },
    { time: "17:10", base: 24 },
    { time: "19:05", base: 30 },
    { time: "20:50", base: 24 },
  ],
  bestRate: 0.985,
  baseDuration: 1.1,
  rateMetric: { id: "success", label: "Taux de réussite" },
  outputMetric: { id: "qualified", label: "Leads qualifiés" },
};

const brochureMail: ShowcaseTemplate = {
  identity: {
    id: "brochure-mail",
    name: "Envoi mail de première brochure",
    summary:
      "Compose et envoie la brochure d'accueil personnalisée au nouveau lead.",
    description:
      "Dès la création du lead, l'automatisation sélectionne le modèle de mail, personnalise le contenu à partir des données du prospect, vérifie la délivrabilité et la conformité, puis envoie la brochure avec suivi d'ouverture.",
    status: "active",
    trigger: "Nouveau lead créé dans le CRM",
    scenarioName: "Envoi mail de première brochure",
    accent: "gold",
    outputKind: "recipients",
    graph: {
      layers: [
        {
          id: "in",
          role: "input",
          title: "Entrée",
          nodes: [
            {
              id: "lead",
              label: "Nouveau lead",
              caption: "Fiche prospect créée",
            },
          ],
        },
        {
          id: "h1",
          role: "hidden",
          title: "Préparation",
          nodes: hiddenNodes("h1", 3),
        },
        {
          id: "h2",
          role: "hidden",
          title: "Personnalisation",
          nodes: hiddenNodes("h2", 4),
        },
        {
          id: "h3",
          role: "hidden",
          title: "Contrôles",
          nodes: hiddenNodes("h3", 3),
        },
        {
          id: "out",
          role: "output",
          title: "Envoi",
          nodes: [
            {
              id: "sent",
              label: "Brochure envoyée",
              caption: "Mail et PDF tracké",
              tone: "success",
            },
          ],
        },
      ],
    },
  },
  /*
   * Amplitude délibérément plus faible que celle de la qualification : deux
   * échelles différentes exposent tout calcul de hauteur codé en dur.
   */
  rhythm: [
    { time: "07:50", base: 12 },
    { time: "08:30", base: 18 },
    { time: "09:40", base: 21 },
    { time: "10:15", base: 26 },
    { time: "11:05", base: 19 },
    { time: "12:25", base: 23 },
    { time: "13:15", base: 31 },
    { time: "14:40", base: 17 },
    { time: "15:20", base: 22 },
    { time: "17:05", base: 15 },
    { time: "18:30", base: 20 },
    { time: "19:45", base: 24 },
    { time: "21:10", base: 20 },
  ],
  bestRate: 0.99,
  baseDuration: 1.9,
  rateMetric: { id: "delivery", label: "Délivrabilité" },
  outputMetric: { id: "sent", label: "Brochures envoyées" },
};

const TEMPLATES: ShowcaseTemplate[] = [qualificationLeads, brochureMail];

/** Toutes les automatisations du projet, telles qu'elles se sont déroulées ce jour-là. */
export function buildShowcasesForDay(day: IsoDay): AutomationShowcase[] {
  return TEMPLATES.map((template) => buildShowcase(template, day));
}

/** `undefined` si le slug ne correspond à aucune automatisation. */
export function buildShowcaseForDay(
  automationId: string,
  day: IsoDay,
): AutomationShowcase | undefined {
  const template = TEMPLATES.find(
    (item) => item.identity.id === automationId,
  );

  return template ? buildShowcase(template, day) : undefined;
}
