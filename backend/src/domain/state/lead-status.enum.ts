export enum LeadStatus {
  // état corrélé à l'état des appels
  NOUVEAU = 'nouveau',
  INTERESSE = 'intéressé',
  A_RECONTACTER = 'a_recontacter',

  // état corrélé à l'état du devis
  DEVIS_A_ENVOYER = 'devis_a_envoyer',
  DEVIS_ENVOYE = 'devis_envoyé',
  ACQUIS = 'acquis',

  // état corrélé aux deux
  PERDU = 'perdu',
}
