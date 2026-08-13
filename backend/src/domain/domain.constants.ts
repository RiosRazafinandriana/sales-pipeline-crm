// Source de vérité unique du vocabulaire métier : toutes les valeurs fermées
// que peuvent prendre les colonnes d'état, quel que soit le module qui les lit.
// Aucun module feature ne possède ce vocabulaire, il ne vit donc dans aucun.

// strictement équivalent aux statuts des leads
export enum Column {
  NOUVEAU = 'nouveau',
  EN_QUALIFICATION = 'en_qualification',
  DEVIS_A_ENVOYER = 'devis_a_envoyer',
  A_RECONTACTER = 'a_recontacter',
  DEVIS_ENVOYE = 'devis_envoyé',
  A_REPONDU = 'a_repondu',
  A_RELANCER = 'a_relancer',
  ACQUIS = 'acquis',
  PERDU = 'perdu',
}

export enum Transition {
  // Nouveau
  NOUVEAU_VERS_EN_QUALIFICATION = `${Column.NOUVEAU} - ${Column.EN_QUALIFICATION}`,

  // En qualification
  EN_QUALIFICATION_VERS_DEVIS_A_ENVOYER = `${Column.EN_QUALIFICATION} - ${Column.DEVIS_A_ENVOYER}`,
  EN_QUALIFICATION_VERS_A_RECONTACTER = `${Column.EN_QUALIFICATION} - ${Column.A_RECONTACTER}`,
  EN_QUALIFICATION_VERS_PERDU = `${Column.EN_QUALIFICATION} - ${Column.PERDU}`,

  // Devis à envoyer
  DEVIS_A_ENVOYER_VERS_DEVIS_ENVOYE = `${Column.DEVIS_A_ENVOYER} - ${Column.DEVIS_ENVOYE}`,

  // À recontacter
  A_RECONTACTER_VERS_PERDU = `${Column.A_RECONTACTER} - ${Column.PERDU}`,
  A_RECONTACTER_VERS_DEVIS_A_ENVOYER = `${Column.A_RECONTACTER} - ${Column.DEVIS_A_ENVOYER}`,

  // Devis envoyé
  DEVIS_ENVOYE_VERS_A_REPONDU = `${Column.DEVIS_ENVOYE} - ${Column.A_REPONDU}`,
  DEVIS_ENVOYE_VERS_A_RELANCER = `${Column.DEVIS_ENVOYE} - ${Column.A_RELANCER}`,

  // À répondu
  A_REPONDU_VERS_ACQUIS = `${Column.A_REPONDU} - ${Column.ACQUIS}`,
  A_REPONDU_VERS_DEVIS_A_ENVOYER = `${Column.A_REPONDU} - ${Column.DEVIS_A_ENVOYER}`,
  A_REPONDU_VERS_PERDU = `${Column.A_REPONDU} - ${Column.PERDU}`,

  // À relancer
  A_RELANCER_VERS_A_REPONDU = `${Column.A_RELANCER} - ${Column.A_REPONDU}`,
  A_RELANCER_VERS_DEVIS_ENVOYE = `${Column.A_RELANCER} - ${Column.DEVIS_ENVOYE}`, // n'est pas implémentée délibérément pour le moment
  A_RELANCER_VERS_PERDU = `${Column.A_RELANCER} - ${Column.PERDU}`,
}

export enum appelState {
  A_REPONDU = 'a_repondu',
  NRP = 'nrp',
  MESSAGERIE = 'messagerie',
  NON_ATTRIBUE = 'non_attribué',
}

export enum InteractionsType {
  APPEL = 'appel',
  RAPPEL = 'rappel',
  COMMENTAIRE = 'commentaire',
  RDV = 'rdv', // plusieurs types
  CHANGEMENT_STATUT = 'changement_statut',
  MESSAGE = 'message', // plusieurs canaux
  RELANCE = 'relance',
  REPONSE_DEVIS = 'reponse_devis',
  CONSULTATION_DEVIS = 'consultation_devis',
  PAIEMENT = 'paiement',
}

export enum InteractionActorType {
  COMMERCIAL = 'commercial',
  SYSTEME = 'système',
}

export enum AppointmentType {
  DECOUVERTE = 'rdv_decouverte',
  COMMERCIAL = 'rdv',
  CLOSING = 'rdv_closing',
}

export enum AppointmentStatus {
  PLANIFIE = 'planned',
  CONFIRME = 'confirmed',
  EFFECTUE = 'completed',
  ANNULE = 'cancelled',
  ABSENT = 'no_show',
}

export enum CalendarSyncStatus {
  NON_SYNCHRONISE = 'not_synced',
  EN_ATTENTE = 'pending',
  SYNCHRONISE = 'synced',
  ERREUR = 'error',
}

// Canaux d'une interaction sortante, colonne `interactions.canal`.
export enum Canal {
  GMAIL = 'gmail',
  WHATSAPP = 'whatsapp',
  SMS = 'sms',
}

// Statut d'un message sortant. Partage la colonne `statut_communication` avec
// `appelState` : la valeur attendue dépend du type de l'interaction.
export enum StatutMessage {
  ENVOYE = 'envoyé',
}

// Statuts de devis. Valeurs exactes de la colonne `devis.devis_status`
// (cf. database/schema.sql) : source de vérité unique du vocabulaire devis.
export enum StatutDevis {
  BROUILLON = 'brouillon',
  ENVOYE = 'envoyé',
  SIGNE = 'signé',
  REFUSE = 'refusé',
  PAYE = 'payé',
}

// Le paiement est volontairement séparé du statut commercial du lead et du
// statut documentaire du devis. Plusieurs versements peuvent solder un devis.
export enum QuotePaymentStatus {
  UNPAID = 'unpaid',
  PARTIAL = 'partial',
  PAID = 'paid',
}

export enum QuotePaymentMethod {
  BANK_TRANSFER = 'bank_transfer',
  CARD = 'card',
  CASH = 'cash',
  CHECK = 'check',
  OTHER = 'other',
}
