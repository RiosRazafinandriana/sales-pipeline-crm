export enum LeadStatus {
  // état corrélé à l'état des appels
  NOUVEAU = 'nouveau',
  INTERESSE = 'intéressé',
  A_RECONTACTER = 'a_recontacter',

  // état corrélé à l'état du devis
  DEVIS_ENVOYE = 'devis_envoyé',
  EN_ATTENTE_REPONSE = 'en_attente_reponse',
  ACQUIS = 'acquis',

  // état corrélé aux deux
  PERDU = 'perdu',
}
