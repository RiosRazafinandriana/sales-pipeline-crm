/**
 * Catalogue éditorial des automatisations du portail client.
 *
 * Ce fichier ne contient AUCUN chiffre : les volumes, taux et durées viennent
 * de `/api/automations`. Il ne porte que ce que la base ne sait pas dire, à
 * savoir la façon de présenter un scénario Make : sa phrase de résumé, son
 * déclencheur en clair, sa teinte, la forme de son graphe et le nom de ce qu'il
 * produit.
 *
 * La clé de jointure est le NOM du scénario Make, tel qu'il figure dans
 * `make_automations.name`. Le conserver exact est ce qui rattache la
 * présentation aux chiffres.
 *
 * Un scénario absent du catalogue reste affichable : il retombe sur
 * `DEFAULT_PRESENTATION`, avec la description saisie côté Make. Sans ce repli,
 * mettre un nouveau scénario en service casserait la page.
 */

import type {
  AutomationAccent,
  AutomationGraph,
  AutomationGraphNode,
  AutomationOutputKind,
} from "./automationShowcase.types";

/** Fabrique les nœuds anonymes d'une couche cachée. */
function hiddenNodes(layerId: string, count: number): AutomationGraphNode[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${layerId}-${index}`,
  }));
}

export type AutomationPresentation = {
  /** Une phrase, affichée sur la carte de la liste. */
  summary: string;
  /** Un paragraphe. Le repli utilise la description saisie côté Make. */
  description: string;
  /** Déclencheur, en clair. */
  trigger: string;
  accent: AutomationAccent;
  outputKind: AutomationOutputKind;
  /**
   * Nom de ce que compte l'automatisation, au pluriel : « leads », « envois ».
   *
   * Une exécution Make du scénario de qualification correspond à un lead entrant,
   * ce qui autorise à compter en leads. Un scénario qui traiterait des lots
   * doit déclarer « exécutions » ici, sinon la page annoncerait des volumes
   * métier que les logs ne contiennent pas.
   */
  unit: string;
  /** Libellé du volume entrant. La journée lui est accolée à l'affichage. */
  sourceMetric: { id: string; label: string };
  /** Libellé du taux de réussite, qui diffère d'une automatisation à l'autre. */
  rateMetric: { id: string; label: string };
  /** Libellé du volume sortant. */
  outputMetric: { id: string; label: string };
  graph: AutomationGraph;
};

const qualificationLeads: AutomationPresentation = {
  summary: "Score chaque lead entrant et le range en chaud, tiède ou froid.",
  description:
    "À chaque nouveau lead, l'automatisation croise les informations du formulaire, l'historique de l'entreprise et les signaux d'engagement pour produire un score, puis achemine le lead vers le circuit de traitement adapté.",
  trigger: "Nouveau lead entrant",
  accent: "green",
  outputKind: "database",
  unit: "leads",
  sourceMetric: { id: "runs", label: "Leads reçus" },
  rateMetric: { id: "success", label: "Taux de réussite" },
  outputMetric: { id: "qualified", label: "Leads qualifiés" },
  graph: {
    layers: [
      {
        id: "in",
        role: "input",
        title: "Entrée",
        nodes: [
          { id: "lead", label: "Nouveau lead", caption: "Fiche prospect créée" },
        ],
      },
      { id: "h1", role: "hidden", title: "Extraction", nodes: hiddenNodes("h1", 4) },
      { id: "h2", role: "hidden", title: "Pondération", nodes: hiddenNodes("h2", 5) },
      { id: "h3", role: "hidden", title: "Scoring", nodes: hiddenNodes("h3", 4) },
      {
        id: "out",
        role: "output",
        title: "Qualification",
        nodes: [
          { id: "hot", label: "Chaud", caption: "Rappel sous 2 h", tone: "danger" },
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

const brochureMail: AutomationPresentation = {
  summary:
    "Compose et envoie la brochure d'accueil personnalisée au nouveau lead.",
  description:
    "Dès la création du lead, l'automatisation sélectionne le modèle de mail, personnalise le contenu à partir des données du prospect, vérifie la délivrabilité et la conformité, puis envoie la brochure avec suivi d'ouverture.",
  trigger: "Nouveau lead créé dans le CRM",
  accent: "gold",
  outputKind: "recipients",
  unit: "envois",
  sourceMetric: { id: "runs", label: "Leads reçus" },
  rateMetric: { id: "delivery", label: "Délivrabilité" },
  outputMetric: { id: "sent", label: "Brochures envoyées" },
  graph: {
    layers: [
      {
        id: "in",
        role: "input",
        title: "Entrée",
        nodes: [
          { id: "lead", label: "Nouveau lead", caption: "Fiche prospect créée" },
        ],
      },
      { id: "h1", role: "hidden", title: "Préparation", nodes: hiddenNodes("h1", 3) },
      {
        id: "h2",
        role: "hidden",
        title: "Personnalisation",
        nodes: hiddenNodes("h2", 4),
      },
      { id: "h3", role: "hidden", title: "Contrôles", nodes: hiddenNodes("h3", 3) },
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

/**
 * Repli d'un scénario non catalogué. Volontairement sobre : compter des
 * « exécutions » n'engage que ce que les logs Make contiennent réellement,
 * là où « leads » supposerait une exécution par lead.
 */
const DEFAULT_PRESENTATION: AutomationPresentation = {
  summary: "Traitement automatisé appliqué aux données du projet.",
  description:
    "Ce scénario s'exécute automatiquement et journalise chacun de ses passages. Son détail n'a pas encore été documenté.",
  trigger: "Déclenchement automatique",
  accent: "cyan",
  outputKind: "database",
  unit: "exécutions",
  sourceMetric: { id: "runs", label: "Exécutions" },
  rateMetric: { id: "success", label: "Taux de réussite" },
  outputMetric: { id: "succeeded", label: "Exécutions réussies" },
  graph: {
    layers: [
      {
        id: "in",
        role: "input",
        title: "Entrée",
        nodes: [
          { id: "source", label: "Donnée entrante", caption: "Exécution déclenchée" },
        ],
      },
      { id: "h1", role: "hidden", title: "Traitement", nodes: hiddenNodes("h1", 4) },
      { id: "h2", role: "hidden", title: "Contrôles", nodes: hiddenNodes("h2", 3) },
      {
        id: "out",
        role: "output",
        title: "Résultat",
        nodes: [
          {
            id: "done",
            label: "Traitement terminé",
            caption: "Résultat enregistré",
            tone: "success",
          },
        ],
      },
    ],
  },
};

const CATALOG: Record<string, AutomationPresentation> = {
  "Qualification Leads": qualificationLeads,
  "Envoi mail de première brochure": brochureMail,
};

/**
 * `isDefault` distingue un scénario catalogué d'un scénario inconnu. L'appelant
 * en a besoin : pour un scénario inconnu, la description saisie côté Make vaut
 * mieux que la phrase générique du repli, alors qu'elle ne doit jamais écraser
 * la description rédigée d'un scénario catalogué.
 */
export function presentationFor(
  scenarioName: string,
): AutomationPresentation & { isDefault: boolean } {
  const presentation = CATALOG[scenarioName];

  return presentation
    ? { ...presentation, isDefault: false }
    : { ...DEFAULT_PRESENTATION, isDefault: true };
}
