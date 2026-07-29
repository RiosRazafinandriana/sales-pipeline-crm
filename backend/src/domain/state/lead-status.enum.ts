export enum LeadStatus {
  // état corrélé à l'état des appels
  NOUVEAU = 'nouveau',
  INTERESSE = 'intéressé',
  A_RECONTACTER = 'a_recontacter',

  // état corrélé à l'état du devis
  DEVIS_A_ENVOYER = 'devis_a_envoyer',
  DEVIS_ENVOYE = 'devis_envoyé',
  A_RELANCER = 'a_relancer',
  ACQUIS = 'acquis',

  // État FLOTTANT : déclaré pour que la colonne kanban « replied » interroge une
  // valeur connue du domaine, mais volontairement non câblé pour l'instant —
  // aucune dérivation n'y mène et aucune transition n'en part. Décider de son
  // rôle dans le tunnel avant de l'ouvrir.
  A_REPONDU = 'a_repondu',

  // état corrélé aux deux
  PERDU = 'perdu',
}
