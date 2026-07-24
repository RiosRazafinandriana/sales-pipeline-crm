import type { KanbanStage, LeadStage } from "./commercialDashboard.types";

export const KANBAN_STAGES: KanbanStage[] = [
  { id: "to-contact", label: "À contacter", tone: "warning" },
  { id: "quote-preparation", label: "Préparer le devis", tone: "warning" },
  { id: "quote-to-send", label: "À envoyer le devis", tone: "warning" },
  { id: "follow-up", label: "À relancer", tone: "warning" },
  { id: "replied", label: "Client ayant répondu", tone: "success" },
  { id: "waiting", label: "En attente de réponse", tone: "success" },
];

/**
 * Correspondance entre l'id de colonne Kanban (front, `LeadStage`) et la clé
 * de statut attendue par l'API backend dans le paramètre `statuses`.
 *
 * Doit rester synchro avec le `STATUS_MAP` côté backend :
 *   a_contacter        -> ['nouveau']
 *   a_preparer         -> ['intéressé']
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
  intéressé: "quote-preparation",
  devis_envoyé: "quote-to-send",
  a_relancer: "follow-up",
  a_repondu: "replied",
  en_attente_reponse: "waiting",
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
