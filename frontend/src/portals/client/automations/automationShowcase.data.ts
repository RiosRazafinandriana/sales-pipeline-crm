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
 * La journée est figée au 2026-08-03 ; `automationShowcase.source.ts` la
 * rebase sur la date du jour à l'exécution.
 */

import type {
  AutomationGraphNode,
  AutomationPipelineBatch,
  AutomationShowcase,
} from "./automationShowcase.types";

/** Journée de référence des données de démonstration. */
export const DEMO_DATE = "2026-08-03";
const DEMO_OFFSET = "+02:00";
const DEMO_TIME_ZONE = "Europe/Paris";

/** Fabrique les nœuds anonymes d'une couche cachée. */
function hiddenNodes(layerId: string, count: number): AutomationGraphNode[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${layerId}-${index}`,
  }));
}

/** Construit un lot à partir d'une heure locale « HH:MM ». */
function batch(
  prefix: string,
  time: string,
  count: number,
  source: string,
): AutomationPipelineBatch {
  return {
    id: `${prefix}-${time.replace(":", "")}`,
    receivedAt: `${DEMO_DATE}T${time}:00${DEMO_OFFSET}`,
    count,
    source,
    status: "success",
  };
}

function dayBounds(startHour: string, endHour: string) {
  return {
    date: DEMO_DATE,
    timeZone: DEMO_TIME_ZONE,
    startsAt: `${DEMO_DATE}T${startHour}:00:00${DEMO_OFFSET}`,
    endsAt: `${DEMO_DATE}T${endHour}:00:00${DEMO_OFFSET}`,
  };
}

const qualificationLeads: AutomationShowcase = {
  id: "qualification-leads",
  name: "Qualification Leads",
  summary: "Score chaque lead entrant et le range en chaud, tiède ou froid.",
  description:
    "À chaque nouveau lead, l'automatisation croise les informations du formulaire, l'historique de l'entreprise et les signaux d'engagement pour produire un score, puis achemine le lead vers le circuit de traitement adapté.",
  status: "active",
  trigger: "Nouveau lead entrant (formulaire, appel, import)",
  scenarioName: "Qualification Leads",
  accent: "green",
  pipelineInsights: {
    sourceTotal: 412,
    sourcePeriod: "aujourd'hui",
    lastEntryAt: "14:32",
    day: dayBounds("08", "15"),
    // Trié du plus ancien au plus récent. Total : 412, comme sourceTotal.
    batches: [
      batch("qualification", "08:05", 18, "Formulaire"),
      batch("qualification", "08:40", 26, "Formulaire"),
      batch("qualification", "09:15", 35, "Import"),
      batch("qualification", "09:52", 31, "Formulaire"),
      batch("qualification", "10:30", 48, "Import"),
      batch("qualification", "11:08", 42, "Formulaire"),
      batch("qualification", "11:45", 29, "Appel"),
      batch("qualification", "12:20", 17, "Formulaire"),
      batch("qualification", "13:05", 33, "Import"),
      batch("qualification", "13:40", 51, "Formulaire"),
      batch("qualification", "14:06", 22, "Appel"),
      batch("qualification", "14:18", 28, "Import"),
      batch("qualification", "14:32", 32, "Formulaire"),
    ],
    processingBatchLabel: "Lot #482",
    processingCount: 32,
    processingDuration: "1,4 s",
    processingThroughput: "17 leads/s",
    outputTotal: 389,
    outputRate: "98,3 %",
    lastOutputAt: "14:32",
  },
  metrics: [
    { id: "runs", label: "Leads reçus aujourd'hui", value: "412" },
    {
      id: "success",
      label: "Taux de réussite",
      value: "98,3 %",
      tone: "success",
    },
    { id: "duration", label: "Durée moyenne", value: "1,4 s" },
    { id: "qualified", label: "Leads qualifiés", value: "389" },
  ],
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
            caption: "Formulaire, appel, import",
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
};

const brochureMail: AutomationShowcase = {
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
  pipelineInsights: {
    sourceTotal: 268,
    sourcePeriod: "aujourd'hui",
    lastEntryAt: "13:48",
    day: dayBounds("08", "14"),
    // Trié du plus ancien au plus récent. Total : 268, comme sourceTotal.
    batches: [
      batch("brochure", "08:20", 12, "CRM"),
      batch("brochure", "09:05", 19, "CRM"),
      batch("brochure", "09:48", 23, "Formulaire"),
      batch("brochure", "10:26", 41, "Import"),
      batch("brochure", "11:02", 27, "CRM"),
      batch("brochure", "11:40", 22, "Formulaire"),
      batch("brochure", "12:15", 24, "CRM"),
      batch("brochure", "12:55", 36, "Import"),
      batch("brochure", "13:20", 34, "Formulaire"),
      batch("brochure", "13:48", 30, "CRM"),
    ],
    processingBatchLabel: "Lot #318",
    processingCount: 30,
    processingDuration: "2,2 s",
    processingThroughput: "7 leads/s",
    outputTotal: 265,
    outputRate: "99,1 %",
    lastOutputAt: "13:48",
  },
  metrics: [
    { id: "runs", label: "Leads reçus aujourd'hui", value: "268" },
    {
      id: "delivery",
      label: "Délivrabilité",
      value: "99,1 %",
      tone: "success",
    },
    { id: "duration", label: "Durée moyenne", value: "2,2 s" },
    { id: "sent", label: "Brochures envoyées", value: "265" },
  ],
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
};

export const AUTOMATION_SHOWCASES: AutomationShowcase[] = [
  qualificationLeads,
  brochureMail,
];
