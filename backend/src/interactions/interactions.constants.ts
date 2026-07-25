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

// Résultat d'un appel (`interactions.statut_communication` quand type = 'appel').
// C'est cette valeur qui dérive la transition du lead (cf. couche domaine/state) :
//   a_repondu      -> lead intéressé OU perdu (choix du commercial)
//   a_recontacter  -> lead a_recontacter (englobe la messagerie)
//   nrp / non_attribué -> aucun changement de statut du lead
export enum StatutAppel {
  A_REPONDU = 'a_repondu',
  NRP = 'nrp',
  NON_ATTRIBUE = 'non_attribué',
  A_RECONTACTER = 'a_recontacter',
}

// Statut d'envoi d'un message (`interactions.statut_communication` quand type =
// 'message'). Vocabulaire distinct du résultat d'appel. À compléter au besoin
// (ex: délivré, lu).
export enum StatutMessage {
  ENVOYE = 'envoyé',
}

export enum AuteurType {
  COMMERCIAL = 'commercial',
  SYSTEME = 'système',
}
