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

/**
 * Geste propre à l'automatisation, qui décide de toute sa mise en scène : le
 * pictogramme animé au centre, le glyphe porté par les étiquettes en mouvement
 * et le nœud de sortie.
 *
 * Un engrenage disait « traitement » sans rien dire de plus, et toutes les
 * automatisations se ressemblant d'un projet à l'autre, chaque client voyait le
 * même dessin. Une scène nomme ce que le scénario fait vraiment.
 *
 * `scoring` : un lead entre, il en ressort noté et rangé par température.
 * `mailing` : un message part vers une personne.
 * `handoff` : une carte de suivi est créée pour l'équipe commerciale.
 * `generic` : scénario non documenté, repli neutre.
 *
 * Clé nommée et non composant React : le catalogue reste déclaratif, comme
 * pour `accent` et `tone`.
 */
export type AutomationScene = "scoring" | "mailing" | "handoff" | "generic";

/**
 * Tranche de deux heures, telle que le serveur l'a déjà calculée.
 *
 * Le regroupement se fait côté API et non ici : l'heure d'une exécution se lit
 * dans le fuseau du projet, que seul le serveur connaît. Un découpage refait
 * dans le navigateur suivrait le fuseau du lecteur et placerait les mêmes
 * exécutions dans des tranches différentes selon d'où l'on consulte.
 *
 * `startHour` suffit à situer la tranche : la grille est fixe, douze tranches
 * de minuit à minuit. Le libellé se calcule à l'affichage.
 */
export type AutomationDaySlot = {
  /** Heure de début, de 0 à 22, dans le fuseau du projet. */
  startHour: number;
  count: number;
  /**
   * Part de `count` issue d'un rattrapage : une file vidée d'un coup après une
   * reprise du scénario. Ces leads existent, mais ne sont pas arrivés à cette
   * heure-là. Signalé plutôt que masqué, sinon la tranche se lirait comme un
   * pic d'activité qui n'a pas eu lieu.
   */
  catchUp: number;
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
  /** Heure de la dernière exécution, « 20:50 », ou tiret si la journée est vide. */
  lastEntryAt: string;
  day: AutomationPipelineDay;
  /** Douze tranches ordonnées de 00h à 22h, tranches vides comprises. */
  slots: AutomationDaySlot[];
  processingBatchLabel: string;
  processingCount: number;
  processingDuration: string;
  /**
   * Charge moyenne d'une exécution, « 14 opérations ».
   *
   * Remplace un débit en « leads/s » que rien ne permettait de calculer : les
   * logs Make donnent une durée par exécution, pas un flux.
   */
  processingOperations: string;
  outputTotal: number;
  outputRate: string;
  lastOutputAt: string;
  /** Total des exécutions de rattrapage de la journée. Zéro le reste du temps. */
  catchUpTotal: number;
};

export type AutomationMetric = {
  id: string;
  label: string;
  /** Déjà formatée en français : l'API renvoie des nombres, pas des libellés. */
  value: string;
  tone?: AutomationTone;
};

export type AutomationShowcase = {
  /** `scenario_id` Make, utilisé tel quel dans l'URL de détail. */
  id: string;
  name: string;
  /** Une phrase, affichée sur la carte de la liste. */
  summary: string;
  /** Un paragraphe, affiché sur la page de détail. */
  description: string;
  status: AutomationStatus;
  /** Déclencheur de l'automatisation, en clair. */
  trigger: string;
  /** Nom exact du scénario Make. Clé de jointure avec le catalogue éditorial. */
  scenarioName: string;
  accent: AutomationAccent;
  /** Décide de toute la mise en scène : centre, glyphes et nœud de sortie. */
  scene: AutomationScene;
  metrics: AutomationMetric[];
  pipelineInsights: AutomationPipelineInsights;
  graph: AutomationGraph;
};
