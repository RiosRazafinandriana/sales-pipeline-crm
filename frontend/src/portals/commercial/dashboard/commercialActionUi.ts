import type { CommercialAction } from "./commercialDashboard.types";

export type CommercialDialogCopy = {
  eyebrow: string;
  title: string;
  description: string;
  submitLabel: string;
};

type DialogKind =
  | "take-lead"
  | "call"
  | "send-quote"
  | "validate-follow-up"
  | "process-response"
  | "record-payment"
  | "mark-lost"
  | "fix-phone"
  | "prepare-reminder"
  | "prepare-appointment"
  | "quote-tracking"
  | "history";

const DIALOG_COPY: Record<DialogKind, CommercialDialogCopy> = {
  "take-lead": {
    eyebrow: "Prise en charge",
    title: "Démarrer la qualification",
    description:
      "Le lead passera en qualification et restera accessible dans le pipeline.",
    submitLabel: "Prendre en charge",
  },
  call: {
    eyebrow: "Compte rendu d’appel",
    title: "Quel est le résultat de l’appel ?",
    description:
      "Le résultat détermine automatiquement la prochaine action proposée.",
    submitLabel: "Enregistrer le résultat",
  },
  "send-quote": {
    eyebrow: "Envoi rapide",
    title: "Vérifier et envoyer le devis",
    description:
      "Contrôlez le destinataire, le message et le document avant l’envoi.",
    submitLabel: "Envoyer le devis",
  },
  "validate-follow-up": {
    eyebrow: "Validation humaine",
    title: "Relance prête à être envoyée",
    description:
      "Le contenu a été préparé automatiquement. Vous gardez le contrôle de l’envoi.",
    submitLabel: "Valider et envoyer",
  },
  "process-response": {
    eyebrow: "Réponse client",
    title: "Traiter la réponse reçue",
    description:
      "Choisissez la prochaine étape commerciale après lecture du message.",
    submitLabel: "Appliquer la prochaine étape",
  },
  "record-payment": {
    eyebrow: "Suivi financier",
    title: "Enregistrer un paiement reçu",
    description:
      "Saisissez uniquement un règlement réellement reçu. Aucun lien de paiement ne sera envoyé.",
    submitLabel: "Enregistrer le paiement",
  },
  "mark-lost": {
    eyebrow: "Clôture commerciale",
    title: "Classer ce lead comme perdu",
    description:
      "Confirmez le contexte avant de déplacer définitivement la carte.",
    submitLabel: "Confirmer la perte",
  },
  "fix-phone": {
    eyebrow: "Coordonnées",
    title: "Corriger le numéro du prospect",
    description:
      "La modification est simulée côté frontend tant qu’aucun endpoint dédié n’est disponible.",
    submitLabel: "Enregistrer le numéro",
  },
  "prepare-reminder": {
    eyebrow: "Rappel",
    title: "Planifier un rappel",
    description:
      "Choisissez une date précise pour recontacter le prospect sans confondre avec un rendez-vous.",
    submitLabel: "Enregistrer le rappel",
  },
  "prepare-appointment": {
    eyebrow: "Rendez-vous",
    title: "Préparer le prochain rendez-vous",
    description:
      "Centralisez l’échéance et les points à aborder avec le prospect.",
    submitLabel: "Enregistrer le rendez-vous",
  },
  "quote-tracking": {
    eyebrow: "Suivi du devis",
    title: "Chronologie commerciale",
    description:
      "Retrouvez les derniers événements et préparez la prochaine relance.",
    submitLabel: "Fermer",
  },
  history: {
    eyebrow: "Historique",
    title: "Activité du lead",
    description: "Consultez les informations utiles avant d’agir.",
    submitLabel: "Fermer",
  },
};

export function getCommercialDialogCopy(action: CommercialAction): CommercialDialogCopy {
  const kind = action.primaryKind;
  if (!kind) return DIALOG_COPY.history;
  return DIALOG_COPY[kind as DialogKind] ?? DIALOG_COPY.history;
}

export function getCommercialDialogBehavior(action: CommercialAction) {
  const kind = action.primaryKind;
  return {
    isEmailDialog: kind === "send-quote" || kind === "validate-follow-up",
    isHistoryDialog: kind === "quote-tracking" || kind === "view-history",
    isTakeLeadDialog: kind === "take-lead",
    isCallDialog: kind === "call",
    isProcessResponseDialog: kind === "process-response",
    isPaymentDialog: kind === "record-payment",
    isMarkLostDialog: kind === "mark-lost",
    isFixPhoneDialog: kind === "fix-phone",
    isReminderDialog: kind === "prepare-reminder",
    isAppointmentDialog: kind === "prepare-appointment",
  };
}
