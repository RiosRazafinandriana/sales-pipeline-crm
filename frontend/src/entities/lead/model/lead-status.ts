export const LEAD_STATUSES = [
  "nouveau",
  "en_qualification",
  "devis_a_envoyer",
  "a_recontacter",
  "devis_envoyé",
  "a_repondu",
  "a_relancer",
  "acquis",
  "perdu",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isLeadStatus(value: unknown): value is LeadStatus {
  return LEAD_STATUSES.includes(value as LeadStatus);
}
