// Valeurs métier de `qualified_leads.lead_status` (cf. database/schema.sql).
// Source de vérité unique du vocabulaire d'état du lead : remplace les strings
// magiques éparpillées dans les services (kanban, devis, kpi...) et sert de base
// aux tables de transition et aux règles de dérivation de la couche domaine.
export enum LeadStatus {
  NOUVEAU = 'nouveau',
  CONTACTE = 'contacté',
  INTERESSE = 'intéressé',
  A_RECONTACTER = 'a_recontacter',
  DEVIS_ENVOYE = 'devis_envoyé',
  EN_ATTENTE_REPONSE = 'en_attente_reponse',
  ACQUIS = 'acquis',
  PERDU = 'perdu',
}
