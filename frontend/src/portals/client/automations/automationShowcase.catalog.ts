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
 * `make_automations.name`, à la faute d'orthographe près : c'est le nom écrit
 * par Make qui fait foi, jamais sa version corrigée.
 *
 * Sont catalogués les scénarios MÉTIER, ceux dont le client reconnaît l'effet :
 * qualification des leads, envoi de brochure, création de la carte de suivi.
 * Les scénarios d'infrastructure restent non catalogués et retombent sur
 * `DEFAULT_PRESENTATION`, qui compte sobrement des exécutions. Sans ce repli,
 * mettre un nouveau scénario en service casserait la page.
 *
 * Compter en « leads » suppose qu'une exécution vaut un lead. C'est le cas de
 * ces scénarios, dont le déclencheur traite un bundle par personne, et cela a
 * été vérifié à la milliseconde sur le scénario d'entrée du CRM. Tout scénario
 * dont ce n'est pas établi doit compter en « exécutions ».
 *
 * « Leads TRAITÉS » et non « reçus » : ces scénarios écrivent dans la base du
 * funnel, et seule une partie de ces leads remonte ensuite dans Monetiq Flow.
 * Un même 29 juillet affiche donc une trentaine de leads ici et deux ou trois
 * sur la page Leads. Les deux chiffres sont exacts ; « traités » dit ce que
 * l'automatisation a fait sans laisser entendre que le CRM en a autant.
 */

import type {
  AutomationAccent,
  AutomationGraph,
  AutomationGraphNode,
  AutomationScene,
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
  /** Geste de l'automatisation : décide du centre, des glyphes et de la sortie. */
  scene: AutomationScene;
  /** Nom de ce que compte l'automatisation, au pluriel : « leads », « envois ». */
  unit: string;
  /** Libellé du volume entrant. La journée lui est accolée à l'affichage. */
  sourceMetric: { id: string; label: string };
  /** Libellé du taux de réussite, qui diffère d'une automatisation à l'autre. */
  rateMetric: { id: string; label: string };
  /** Libellé du volume sortant. */
  outputMetric: { id: string; label: string };
  graph: AutomationGraph;
};

/**
 * Qualification des leads. Décrite d'après le scénario Make : déclencheur
 * Supabase, extraction des champs du formulaire, calcul d'un score, contrôle de
 * doublon, puis écriture de la fiche scorée.
 */
const qualificationLeads: AutomationPresentation = {
  summary: "Score chaque lead entrant et le range en chaud, tiède ou froid.",
  description:
    "À chaque nouveau lead, l'automatisation croise les informations du formulaire, l'historique de l'entreprise et les signaux d'engagement pour produire un score, vérifie qu'il ne s'agit pas d'un doublon, puis achemine le lead vers le circuit de traitement adapté.",
  trigger: "Nouveau lead entrant",
  accent: "green",
  scene: "scoring",
  unit: "leads",
  sourceMetric: { id: "runs", label: "Leads traités" },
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

/** Envoi automatique du premier document au nouveau lead. */
const envoiBrochure: AutomationPresentation = {
  summary:
    "Compose et envoie la brochure d'accueil personnalisée au nouveau lead.",
  description:
    "Dès la création du lead, l'automatisation sélectionne le modèle de message, personnalise le contenu à partir des données du prospect, vérifie la délivrabilité, puis envoie la brochure avec suivi d'ouverture.",
  trigger: "Nouveau lead créé",
  accent: "gold",
  scene: "mailing",
  unit: "envois",
  sourceMetric: { id: "runs", label: "Leads traités" },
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
            caption: "Message et pièce jointe suivis",
            tone: "success",
          },
        ],
      },
    ],
  },
};

/**
 * Création de la carte de suivi. Décrite d'après le scénario Make : déclencheur
 * Supabase, temporisation le temps que la fiche soit complète, création de la
 * carte Trello, puis écriture de retour en base.
 */
const suiviTrello: AutomationPresentation = {
  summary: "Crée la carte de suivi commercial pour chaque nouveau lead.",
  description:
    "À chaque nouveau lead enregistré, l'automatisation attend que la fiche soit complète, crée la carte de suivi correspondante dans le tableau commercial avec son étiquette de température, puis réinscrit la référence de la carte en base pour lier les deux.",
  trigger: "Nouveau lead enregistré",
  accent: "blue",
  scene: "handoff",
  unit: "leads",
  sourceMetric: { id: "runs", label: "Leads traités" },
  rateMetric: { id: "success", label: "Taux de réussite" },
  outputMetric: { id: "cards", label: "Cartes créées" },
  graph: {
    layers: [
      {
        id: "in",
        role: "input",
        title: "Entrée",
        nodes: [
          { id: "lead", label: "Nouveau lead", caption: "Fiche enregistrée" },
        ],
      },
      { id: "h1", role: "hidden", title: "Attente", nodes: hiddenNodes("h1", 2) },
      { id: "h2", role: "hidden", title: "Composition", nodes: hiddenNodes("h2", 4) },
      {
        id: "out",
        role: "output",
        title: "Suivi",
        nodes: [
          {
            id: "card",
            label: "Carte de suivi",
            caption: "Référence réinscrite en base",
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
  scene: "generic",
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
          {
            id: "source",
            label: "Donnée entrante",
            caption: "Exécution déclenchée",
          },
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

/*
 * Plusieurs noms Make partagent une présentation quand le traitement est le
 * même à la clientèle près : inventer une différence rédactionnelle là où le
 * scénario est identique tromperait le lecteur.
 */
const CATALOG: Record<string, AutomationPresentation> = {
  // Qualification
  "Qualificationd des leads": qualificationLeads,
  "Qualificationd des leads CVM et MLR": qualificationLeads,
  "Mini Qualification CVM & MLR": qualificationLeads,
  "Mini qualification elegances": qualificationLeads,
  "Qualification des leads elegances et alimentation vers Trello":
    qualificationLeads,

  // Envoi du premier document
  "Envoie mail de premier brochure": envoiBrochure,
  "Envoie mail de premier brochure D.D.E": envoiBrochure,
  Email_Bienvenue_leads: envoiBrochure,

  // Suivi commercial
  "Alimentation trello new leads": suiviTrello,
  "Alimentation trello via google sheet": suiviTrello,
  "Alimentation trello depuis leads qualifié funnel cvm mlr": suiviTrello,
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
