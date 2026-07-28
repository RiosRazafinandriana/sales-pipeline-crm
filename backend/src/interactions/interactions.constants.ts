export enum InteractionType {
  COMMENTAIRE = 'commentaire',
  APPEL = 'appel',
  MESSAGE = 'message',
  CHANGEMENT_STATUT = 'changement_statut',
  RAPPEL = 'rappel',
}

// les types d'interactions qu'on peut insérer directement via l'endpoint post
// exclut RAPPEL dans le type PostableInteractionType
export type PostableInteractionType = Exclude<
  InteractionType,
  InteractionType.RAPPEL
>;


// les types de canal pour les interactions où il y a communication avec le lead
export enum Canal {
  GMAIL = 'gmail',
  WHATSAPP = 'whatsapp',
  SMS = 'sms',
}

// statut des interactions de type appel
export enum StatutAppel {
  A_REPONDU = 'a_repondu',
  NRP = 'nrp',
  NON_ATTRIBUE = 'non_attribué',
}

// statut des interactions de type message
export enum StatutMessage {
  ENVOYE = 'envoyé',
}

// type de l'auteur de lors de l'insertion de l'interaction
export enum AuteurType {
  COMMERCIAL = 'commercial',
  SYSTEME = 'système',
}
