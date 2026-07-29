// Statuts de devis. Valeurs exactes de la colonne `devis.devis_status`
// (cf. database/schema.sql) : source de vérité unique du vocabulaire devis.
export enum StatutDevis {
  BROUILLON = 'brouillon',
  ENVOYE = 'envoyé',
  A_RELANCER = 'a_relancer',
  SIGNE = 'signé',
  REFUSE = 'refusé',
  PAYE = 'payé',
}
