/**
 * Contrat de données des automatisations présentées dans le portail client.
 *
 * Ces types sont volontairement sérialisables en JSON : aucune fonction, aucun
 * composant, aucun nom de token CSS. Ils décrivent ce que devra renvoyer l'API
 * le jour où `automationShowcase.source.ts` basculera sur un vrai endpoint.
 */

export type AutomationStatus = "active" | "paused" | "draft";

/** Teinte d'accent d'une automatisation. Mappée en CSS via `data-accent`. */
export type AutomationAccent = "green" | "gold" | "cyan" | "blue";

/** Ton sémantique d'un nœud ou d'une métrique. Mappé en CSS via `data-tone`. */
export type AutomationTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

export type AutomationNodeRole = "input" | "hidden" | "output";

export type AutomationGraphNode = {
  id: string;
  /** Libellé métier : renseigné sur les entrées et sorties, absent des couches cachées. */
  label?: string;
  /** Précision secondaire affichée sous le libellé. */
  caption?: string;
  tone?: AutomationTone;
};

export type AutomationGraphLayer = {
  id: string;
  role: AutomationNodeRole;
  /** Titre de colonne affiché au-dessus de la couche. */
  title?: string;
  nodes: AutomationGraphNode[];
};

export type AutomationGraphEdge = {
  from: string;
  to: string;
  /** Entre 0 et 1. Module l'opacité, l'épaisseur et la priorité d'animation. */
  weight?: number;
};

export type AutomationGraph = {
  layers: AutomationGraphLayer[];
  /** Absent : le layout génère un maillage complet entre couches consécutives. */
  edges?: AutomationGraphEdge[];
};

/** Issue d'un lot. Dérivée de `status_code` côté API (3 = échec dans le service actuel). */
export type AutomationBatchStatus = "success" | "partial" | "failed";

/**
 * Nature de la sortie de l'automatisation, qui décide de la métaphore visuelle.
 * `database` : les leads qualifiés sont réenregistrés en base.
 * `recipients` : quelque chose part vers des personnes.
 */
export type AutomationOutputKind = "database" | "recipients";

/**
 * Arrivée de leads. Volontairement dépouillée : une arrivée, c'est un instant
 * et un nombre. L'origine n'est pas représentée, les leads viennent de la base
 * et rien d'autre n'est promis que ce que `automation_logs` sait tenir.
 */
export type AutomationPipelineBatch = {
  id: string;
  /**
   * Horodatage d'arrivée, ISO 8601 AVEC offset ("2026-08-03T14:32:00+02:00").
   * Source de vérité unique : le regroupement par tranche de deux heures, la
   * frise et les délais d'animation en dérivent. Le libellé est calculé à
   * l'affichage, jamais stocké : deux vérités divergeraient au premier
   * changement d'heure.
   */
  receivedAt: string;
  count: number;
  status?: AutomationBatchStatus;
};

/**
 * Journée représentée.
 *
 * Pas de bornes à transporter : la grille est fixe, douze tranches de deux
 * heures de minuit à minuit. Un axe calé sur les données se déplacerait
 * latéralement à chaque nouvelle arrivée, ce qui rendrait deux consultations
 * successives incomparables.
 */
export type AutomationPipelineDay = {
  /** Jour représenté, "2026-08-03", exprimé dans `timeZone`. */
  date: string;
  /** Fuseau de référence IANA. Détermine la tranche à laquelle une arrivée appartient. */
  timeZone: string;
};

export type AutomationPipelineInsights = {
  sourceTotal: number;
  sourcePeriod: string;
  lastEntryAt: string;
  day: AutomationPipelineDay;
  /** Trié du plus ancien au plus récent. */
  batches: AutomationPipelineBatch[];
  processingBatchLabel: string;
  processingCount: number;
  processingDuration: string;
  processingThroughput: string;
  outputTotal: number;
  outputRate: string;
  lastOutputAt: string;
};

export type AutomationMetric = {
  id: string;
  label: string;
  /**
   * Valeur déjà formatée par la source.
   * TODO: au branchement API, préférer { value: number; unit: string } et
   * formater à l'affichage avec toLocaleString("fr-FR").
   */
  value: string;
  tone?: AutomationTone;
};

export type AutomationShowcase = {
  /** Slug utilisé tel quel dans l'URL de détail. */
  id: string;
  name: string;
  /** Une phrase, affichée sur la carte de la liste. */
  summary: string;
  /** Un paragraphe, affiché sur la page de détail. */
  description: string;
  status: AutomationStatus;
  /** Déclencheur de l'automatisation, en clair. */
  trigger: string;
  /** Nom exact du scénario Make. Clé de jointure avec /api/automation-metrics. */
  scenarioName: string;
  accent: AutomationAccent;
  /** Décide de la métaphore de sortie : base de données ou destinataires. */
  outputKind: AutomationOutputKind;
  metrics: AutomationMetric[];
  pipelineInsights: AutomationPipelineInsights;
  graph: AutomationGraph;
};
