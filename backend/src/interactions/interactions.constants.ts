// Valeurs métier de la table `interactions` (cf. database/schema.sql).
// Centralisées ici pour être réutilisées par les DTO (validation) et le service
// (aiguillage polymorphe selon le type d'interaction).


// à mettre à jour selon valeur réelle 
export enum InteractionType {
  COMMENTAIRE = 'commentaire',
  APPEL = 'appel',
  MESSAGE = 'message',
  CHANGEMENT_STATUT = 'changement_statut',
}

export enum Canal {
  GMAIL = 'gmail',
  WHATSAPP = 'whatsapp',
  SMS = 'sms',
}

export enum StatutCommunication {
  DECROCHE = 'décroché',
  MESSAGERIE = 'messagerie',
  ENVOYE = 'envoyé',
  NRP = 'nrp',
}

export enum AuteurType {
  COMMERCIAL = 'commercial',
  SYSTEME = 'système',
}
