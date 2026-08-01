import type {
  ActionBucket,
  ActionCategory,
  KanbanStage,
  LeadStage,
  PipelineStage,
} from "./commercialDashboard.types";

export const KANBAN_STAGES: KanbanStage[] = [
  { id: "to-contact", label: "À contacter", tone: "warning" },
  { id: "quote-preparation", label: "Préparer le devis", tone: "warning" },
  { id: "quote-to-send", label: "À envoyer le devis", tone: "warning" },
  { id: "follow-up", label: "À relancer", tone: "warning" },
  { id: "replied", label: "Client ayant répondu", tone: "success" },
  { id: "waiting", label: "En attente de réponse", tone: "success" },
];

export const PIPELINE_STAGES: PipelineStage[] = [
  {
    status: "nouveau",
    label: "Nouveaux",
    shortLabel: "Nouveaux",
    tone: "info",
  },
  {
    status: "en_qualification",
    label: "Intéressés / En qualification",
    shortLabel: "Qualification",
    tone: "info",
  },
  {
    status: "devis_a_envoyer",
    label: "Devis à envoyer",
    shortLabel: "Devis à envoyer",
    tone: "warning",
  },
  {
    status: "a_recontacter",
    label: "À recontacter",
    shortLabel: "À recontacter",
    tone: "warning",
  },
  {
    status: "devis_envoyé",
    label: "Devis envoyés",
    shortLabel: "Devis envoyés",
    tone: "neutral",
  },
  {
    status: "a_repondu",
    label: "A répondu",
    shortLabel: "A répondu",
    tone: "success",
  },
  {
    status: "a_relancer",
    label: "À relancer",
    shortLabel: "À relancer",
    tone: "warning",
  },
  {
    status: "acquis",
    label: "Acquis",
    shortLabel: "Acquis",
    tone: "success",
  },
  {
    status: "perdu",
    label: "Perdus",
    shortLabel: "Perdus",
    tone: "danger",
  },
];

export const ALL_PIPELINE_STATUS_KEYS = PIPELINE_STAGES.map(
  (stage) => stage.status,
);

export const ACTION_BUCKETS: Array<{
  id: ActionBucket;
  label: string;
  caption: string;
}> = [
  { id: "overdue", label: "En retard", caption: "À rattraper en priorité" },
  {
    id: "now",
    label: "À traiter maintenant",
    caption: "Actions disponibles immédiatement",
  },
  {
    id: "today",
    label: "Aujourd’hui",
    caption: "Planifiées avant ce soir",
  },
  {
    id: "upcoming",
    label: "Prochainement",
    caption: "À préparer pour la suite",
  },
];

export const ACTION_FILTERS: Array<{
  id: "all" | ActionCategory;
  label: string;
}> = [
  { id: "all", label: "Tous" },
  { id: "call", label: "Appels" },
  { id: "quote", label: "Devis" },
  { id: "follow-up", label: "Relances" },
  { id: "response", label: "Réponses clients" },
  { id: "appointment", label: "RDV" },
  { id: "other", label: "Autres tâches" },
];

/**
 * Correspondance entre l'id de colonne Kanban (front, `LeadStage`) et la clé
 * de statut attendue par l'API backend dans le paramètre `statuses`.
 *
 * Doit rester synchro avec le `STATUS_MAP` côté backend :
 *   a_contacter        -> ['nouveau']
 *   a_preparer         -> ['en_qualification']
 *   a_envoyer          -> ['devis_envoyé']
 *   a_relancer         -> ['a_relancer']
 *   a_repondu          -> ['a_repondu']
 *   en_attente_reponse -> ['en_attente_reponse']
 */
export const STAGE_TO_STATUS_KEY: Record<LeadStage, string> = {
  "to-contact": "a_contacter",
  "quote-preparation": "a_preparer",
  "quote-to-send": "a_envoyer",
  "follow-up": "a_relancer",
  replied: "a_repondu",
  waiting: "en_attente_reponse",
};

/** Toutes les clés de statut, dans l'ordre des colonnes du board. */
export const ALL_STATUS_KEYS = KANBAN_STAGES.map(
  (stage) => STAGE_TO_STATUS_KEY[stage.id],
);

/**
 * Valeur brute renvoyée par le backend (le "vrai" statut en base) -> stage
 * front. Reconstruite à partir du STATUS_MAP backend que tu m'as donné :
 * nouveau -> a_contacter -> to-contact, etc.
 *
 * Si l'API te renvoie directement la clé kanban (ex: "a_contacter") plutôt
 * que le statut brut (ex: "nouveau"), le mapper dans commercialDashboard.api.ts
 * gère aussi ce cas (voir `resolveStage`).
 */
const RAW_STATUS_TO_STAGE: Record<string, LeadStage> = {
  nouveau: "to-contact",
  en_qualification: "quote-preparation",
  devis_a_envoyer: "quote-preparation",
  a_recontacter: "to-contact",
  devis_envoyé: "waiting",
  a_relancer: "follow-up",
  a_repondu: "replied",
  en_attente_reponse: "waiting",
  acquis: "waiting",
  perdu: "waiting",
};

const STATUS_KEY_TO_STAGE: Record<string, LeadStage> = Object.fromEntries(
  Object.entries(STAGE_TO_STATUS_KEY).map(([stage, key]) => [key, stage]),
) as Record<string, LeadStage>;

/**
 * Résout un `LeadStage` à partir de n'importe quelle valeur de statut
 * renvoyée par l'API : statut brut backend ("nouveau", "a_repondu", ...)
 * ou clé kanban ("a_contacter", ...). Retourne undefined si inconnue.
 */
export function resolveStage(
  rawValue: string | undefined | null,
): LeadStage | undefined {
  if (!rawValue) return undefined;
  return RAW_STATUS_TO_STAGE[rawValue] ?? STATUS_KEY_TO_STAGE[rawValue];
}
