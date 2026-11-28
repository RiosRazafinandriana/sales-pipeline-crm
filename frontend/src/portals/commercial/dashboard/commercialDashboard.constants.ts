import type {
  ActionBucket,
  ActionCategory,
  PipelineStage,
} from "./commercialDashboard.types";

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
  { id: "reminder", label: "Rappels" },
  { id: "quote", label: "Devis" },
  { id: "follow-up", label: "Relances" },
  { id: "response", label: "Réponses clients" },
  { id: "appointment", label: "RDV" },
  { id: "other", label: "Autres tâches" },
];
