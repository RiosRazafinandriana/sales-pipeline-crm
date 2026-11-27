import type {
  CommercialAction,
  CommercialLead,
  QuickActionKind,
} from "./commercialDashboard.types";

export const CommercialLeadAction = {
  Call: "call",
  SendMessage: "send-message",
  PlanReminder: "plan-reminder",
  RescheduleReminder: "reschedule-reminder",
  PlanAppointment: "plan-appointment",
  EditAppointment: "edit-appointment",
  TakeLead: "take-lead",
  FixPhone: "fix-phone",
  CreateQuote: "create-quote",
  CompleteQuote: "complete-quote",
  SendQuote: "send-quote",
  QuoteTracking: "quote-tracking",
  ProcessResponse: "process-response",
  RecordPayment: "record-payment",
  ValidateFollowUp: "validate-follow-up",
  MoveToRelance: "move-to-relance",
  EditQuote: "edit-quote",
  DownloadQuote: "download-quote",
  ViewHistory: "view-history",
  OpenDetails: "open-details",
  MarkLost: "mark-lost",
  AddComment: "add-comment",
  SearchContact: "search-contact",
  SendConfirmation: "send-confirmation",
  PreviewQuote: "preview-quote",
  Cancel: "cancel",
} as const;

export type CommercialLeadAction =
  (typeof CommercialLeadAction)[keyof typeof CommercialLeadAction];

export type CommercialTreatmentPolicy = "none" | "action" | "manual";

export type CommercialLeadActionDefinition = {
  id: CommercialLeadAction;
  label: string;
  primaryKind?: QuickActionKind;
  aliases: string[];
  surfaces: CommercialLeadActionSurface[];
  backendKey: string;
  treatmentPolicy: CommercialTreatmentPolicy;
  requiresPhone?: boolean;
  requiresEmail?: boolean;
  requiresQuote?: boolean;
  requiresAppointment?: boolean;
  requiresLeadOwner?: boolean;
};

export type CommercialLeadActionSurface = "card" | "details" | "menu";

export const COMMERCIAL_LEAD_ACTIONS: Record<
  CommercialLeadAction,
  CommercialLeadActionDefinition
> = {
  [CommercialLeadAction.Call]: {
    id: CommercialLeadAction.Call,
    label: "Appeler",
    primaryKind: "call",
    aliases: ["appeler", "appel", "appeler maintenant"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.call",
    treatmentPolicy: "action",
    requiresPhone: true,
  },
  [CommercialLeadAction.SendMessage]: {
    id: CommercialLeadAction.SendMessage,
    label: "Envoyer un message",
    aliases: [
      "envoyer un message",
      "envoyer un e-mail",
      "repondre par e-mail",
      "répondre par e-mail",
      "message",
      "e-mail",
    ],
    surfaces: ["details", "menu"],
    backendKey: "lead.message.send",
    treatmentPolicy: "action",
    requiresEmail: true,
  },
  [CommercialLeadAction.PlanReminder]: {
    id: CommercialLeadAction.PlanReminder,
    label: "Planifier un rappel",
    aliases: ["planifier un rappel", "programmer une relance", "reporter"],
    surfaces: ["details", "menu"],
    backendKey: "lead.reminder.plan",
    primaryKind: "prepare-reminder",
    treatmentPolicy: "action",
  },
  [CommercialLeadAction.RescheduleReminder]: {
    id: CommercialLeadAction.RescheduleReminder,
    label: "Reporter le rappel",
    aliases: ["reporter le rappel", "reporter"],
    surfaces: ["details", "menu"],
    backendKey: "lead.reminder.reschedule",
    primaryKind: "prepare-reminder",
    treatmentPolicy: "action",
  },
  [CommercialLeadAction.PlanAppointment]: {
    id: CommercialLeadAction.PlanAppointment,
    label: "Planifier RDV",
    primaryKind: "prepare-appointment",
    aliases: [
      "planifier rdv",
      "planifier un rdv",
      "modifier le rendez-vous",
      "rendez-vous",
      "rdv",
    ],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.appointment.plan",
    treatmentPolicy: "action",
  },
  [CommercialLeadAction.EditAppointment]: {
    id: CommercialLeadAction.EditAppointment,
    label: "Modifier le rendez-vous",
    aliases: ["modifier le rendez-vous", "modifier le rdv"],
    surfaces: ["details", "menu"],
    backendKey: "lead.appointment.edit",
    treatmentPolicy: "action",
    requiresAppointment: true,
  },
  [CommercialLeadAction.TakeLead]: {
    id: CommercialLeadAction.TakeLead,
    label: "Prendre en charge",
    aliases: ["prendre en charge", "prendre", "traiter"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.assign.self",
    treatmentPolicy: "manual",
    requiresLeadOwner: true,
  },
  [CommercialLeadAction.FixPhone]: {
    id: CommercialLeadAction.FixPhone,
    label: "Corriger le numéro",
    aliases: ["corriger le numéro", "corriger", "numéro"],
    surfaces: ["details", "menu"],
    backendKey: "lead.phone.fix",
    treatmentPolicy: "action",
    requiresPhone: true,
  },
  [CommercialLeadAction.CreateQuote]: {
    id: CommercialLeadAction.CreateQuote,
    label: "Créer un devis",
    primaryKind: "create-quote",
    aliases: ["créer un devis", "creer un devis", "continuer le devis"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.create",
    treatmentPolicy: "action",
    requiresLeadOwner: true,
  },
  [CommercialLeadAction.CompleteQuote]: {
    id: CommercialLeadAction.CompleteQuote,
    label: "Continuer le devis",
    aliases: ["continuer le devis", "compléter le devis"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.complete",
    treatmentPolicy: "action",
    requiresQuote: true,
  },
  [CommercialLeadAction.SendQuote]: {
    id: CommercialLeadAction.SendQuote,
    label: "Envoyer le devis",
    aliases: ["envoyer le devis", "transmettre le devis"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.send",
    treatmentPolicy: "action",
    requiresQuote: true,
  },
  [CommercialLeadAction.QuoteTracking]: {
    id: CommercialLeadAction.QuoteTracking,
    label: "Voir le suivi",
    aliases: ["voir le suivi", "suivi"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.tracking",
    treatmentPolicy: "none",
    requiresQuote: true,
  },
  [CommercialLeadAction.ProcessResponse]: {
    id: CommercialLeadAction.ProcessResponse,
    label: "Lire et traiter",
    aliases: [
      "lire et traiter",
      "traiter la réponse",
      "confirmer l’affaire gagnée",
    ],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.response.process",
    treatmentPolicy: "action",
    requiresQuote: true,
  },
  [CommercialLeadAction.RecordPayment]: {
    id: CommercialLeadAction.RecordPayment,
    label: "Enregistrer un paiement",
    primaryKind: "record-payment",
    aliases: [
      "enregistrer un paiement",
      "saisir un règlement",
      "paiement reçu",
    ],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.payment.record",
    treatmentPolicy: "action",
    requiresQuote: true,
  },
  [CommercialLeadAction.ValidateFollowUp]: {
    id: CommercialLeadAction.ValidateFollowUp,
    label: "Vérifier et envoyer",
    aliases: ["vérifier et envoyer", "verifier et envoyer"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.followup.validate",
    treatmentPolicy: "action",
  },
  [CommercialLeadAction.MoveToRelance]: {
    id: CommercialLeadAction.MoveToRelance,
    label: "À relancer",
    aliases: ["à relancer", "a relancer", "relancer"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.quote.move_to_relance",
    treatmentPolicy: "action",
    requiresQuote: true,
  },
  [CommercialLeadAction.EditQuote]: {
    id: CommercialLeadAction.EditQuote,
    label: "Modifier le devis",
    aliases: ["modifier le devis", "éditer le devis", "editer le devis"],
    surfaces: ["details", "menu"],
    backendKey: "quote.edit",
    treatmentPolicy: "action",
    requiresQuote: true,
  },
  [CommercialLeadAction.DownloadQuote]: {
    id: CommercialLeadAction.DownloadQuote,
    label: "Télécharger le devis",
    aliases: ["télécharger", "telecharger", "télécharger le pdf"],
    surfaces: ["details", "menu"],
    backendKey: "quote.download",
    treatmentPolicy: "none",
    requiresQuote: true,
  },
  [CommercialLeadAction.ViewHistory]: {
    id: CommercialLeadAction.ViewHistory,
    label: "Voir l’historique",
    primaryKind: "view-history",
    aliases: ["voir l’historique", "voir l'historique", "historique", "suivi"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.history.view",
    treatmentPolicy: "none",
  },
  [CommercialLeadAction.OpenDetails]: {
    id: CommercialLeadAction.OpenDetails,
    label: "Ouvrir la fiche",
    aliases: ["ouvrir la fiche", "fiche"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.details.open",
    treatmentPolicy: "none",
  },
  [CommercialLeadAction.MarkLost]: {
    id: CommercialLeadAction.MarkLost,
    label: "Classer comme perdu",
    aliases: ["classer comme perdu", "perdu"],
    surfaces: ["details", "menu"],
    backendKey: "lead.status.lost",
    primaryKind: "mark-lost",
    treatmentPolicy: "action",
  },
  [CommercialLeadAction.AddComment]: {
    id: CommercialLeadAction.AddComment,
    label: "Ajouter un commentaire",
    aliases: ["ajouter un commentaire", "commentaire"],
    surfaces: ["details", "menu"],
    backendKey: "lead.comment.add",
    treatmentPolicy: "none",
  },
  [CommercialLeadAction.SearchContact]: {
    id: CommercialLeadAction.SearchContact,
    label: "Rechercher un contact",
    aliases: ["rechercher un autre contact", "rechercher un contact"],
    surfaces: ["details", "menu"],
    backendKey: "lead.contact.search",
    treatmentPolicy: "none",
  },
  [CommercialLeadAction.SendConfirmation]: {
    id: CommercialLeadAction.SendConfirmation,
    label: "Envoyer une confirmation",
    aliases: ["envoyer une confirmation", "confirmation"],
    surfaces: ["details", "menu"],
    backendKey: "lead.appointment.confirm",
    treatmentPolicy: "action",
    requiresAppointment: true,
  },
  [CommercialLeadAction.PreviewQuote]: {
    id: CommercialLeadAction.PreviewQuote,
    label: "Prévisualiser",
    aliases: ["prévisualiser", "previsualiser"],
    surfaces: ["details", "menu"],
    backendKey: "quote.preview",
    treatmentPolicy: "none",
    requiresQuote: true,
  },
  [CommercialLeadAction.Cancel]: {
    id: CommercialLeadAction.Cancel,
    label: "Annuler",
    aliases: ["annuler"],
    surfaces: ["details", "menu"],
    backendKey: "action.cancel",
    treatmentPolicy: "none",
  },
};

export const COMMERCIAL_ACTION_SURFACES: CommercialLeadActionSurface[] = [
  "card",
  "details",
  "menu",
];

export function cloneCommercialActionWithKind(
  action: CommercialAction,
  primaryKind: QuickActionKind,
  primaryLabel: string,
): CommercialAction {
  return {
    ...action,
    id: `${action.id}-${primaryKind}`,
    primaryKind,
    primaryLabel,
  };
}

function normalizeActionLabel(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, " ")
    .toLocaleLowerCase("fr")
    .trim();
}

export function resolveCommercialLeadAction(
  label: string,
): CommercialLeadAction | null {
  const normalized = normalizeActionLabel(label);
  const definitions = Object.values(COMMERCIAL_LEAD_ACTIONS);
  const exactMatch = definitions.find((definition) =>
    [definition.label, ...definition.aliases].some(
      (candidate) => normalizeActionLabel(candidate) === normalized,
    ),
  );
  if (exactMatch) return exactMatch.id;

  // Certaines actions reçues du backend ajoutent un contexte au libellé.
  // On choisit alors l'alias le plus spécifique au lieu du premier trouvé :
  // « modifier le devis » ne doit jamais être capturé par « modifier ».
  const partialMatches = definitions.flatMap((definition) =>
    [definition.label, ...definition.aliases]
      .map(normalizeActionLabel)
      .filter((candidate) => normalized.includes(candidate))
      .map((candidate) => ({ id: definition.id, length: candidate.length })),
  );
  partialMatches.sort((left, right) => right.length - left.length);
  return partialMatches[0]?.id ?? null;
}

export function getCommercialLeadActionDefinition(
  actionId: CommercialLeadAction,
): CommercialLeadActionDefinition {
  return COMMERCIAL_LEAD_ACTIONS[actionId];
}

export function getCommercialLeadActionLabel(
  actionId: CommercialLeadAction,
): string {
  return COMMERCIAL_LEAD_ACTIONS[actionId].label;
}

export function getCommercialLeadActionTreatmentPolicy(
  actionId: CommercialLeadAction,
): CommercialTreatmentPolicy {
  return COMMERCIAL_LEAD_ACTIONS[actionId].treatmentPolicy;
}

export function getCommercialLeadActionsForSurface(
  surface: CommercialLeadActionSurface,
): CommercialLeadActionDefinition[] {
  return Object.values(COMMERCIAL_LEAD_ACTIONS).filter((action) =>
    action.surfaces.includes(surface),
  );
}

export function supportsCommercialLeadAction(
  actionId: CommercialLeadAction,
  lead: CommercialLead,
): boolean {
  const action = COMMERCIAL_LEAD_ACTIONS[actionId];
  if (action.requiresPhone && !lead.phone) return false;
  if (action.requiresEmail && !lead.email) return false;
  if (action.requiresQuote && !lead.quote) return false;
  if (action.requiresAppointment && !lead.appointmentAt) return false;
  if (action.requiresLeadOwner && lead.leadStatus === "perdu") return false;
  return true;
}

export function getCommercialActionRegistryIssues(): string[] {
  const issues: string[] = [];
  const seenBackendKeys = new Set<string>();

  for (const action of Object.values(COMMERCIAL_LEAD_ACTIONS)) {
    if (!action.surfaces.length) {
      issues.push(`${action.id} n’a aucune surface déclarée.`);
    }
    for (const surface of action.surfaces) {
      if (!COMMERCIAL_ACTION_SURFACES.includes(surface)) {
        issues.push(`${action.id} utilise une surface inconnue: ${surface}.`);
      }
    }
    if (!action.backendKey.trim()) {
      issues.push(`${action.id} n’a pas de backendKey.`);
    } else if (seenBackendKeys.has(action.backendKey)) {
      issues.push(`backendKey dupliquée: ${action.backendKey}.`);
    } else {
      seenBackendKeys.add(action.backendKey);
    }
    if (!action.aliases.length) {
      issues.push(`${action.id} n’a aucun alias.`);
    }
  }

  return issues;
}

export function assertCommercialActionRegistry(): void {
  const issues = getCommercialActionRegistryIssues();
  if (issues.length === 0) return;

  const message = `Registre d’actions commerciales incohérent:\n- ${issues.join(
    "\n- ",
  )}`;

  if (import.meta.env.DEV) {
    console.warn(message);
    return;
  }

  throw new Error(message);
}

if (import.meta.env.DEV) {
  assertCommercialActionRegistry();
}

export function getAvailableCommercialLeadActions(
  lead: CommercialLead,
  action: CommercialAction | null,
): CommercialLeadActionDefinition[] {
  const actions: CommercialLeadAction[] = [];
  const isClosedLost = lead.leadStatus === "perdu";
  const quoteStatus = (lead.quote?.status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
  const paymentStatus = lead.quote?.paymentStatus ?? "unpaid";

  // Une acceptation ne clôt pas la relation : appel, e-mail, rappel et RDV restent
  // utiles pour organiser acompte, solde, démarrage ou livraison.
  if (lead.phone && !isClosedLost) actions.push(CommercialLeadAction.Call);
  if (lead.email && !isClosedLost) actions.push(CommercialLeadAction.SendMessage);
  if (!isClosedLost && lead.leadStatus !== "nouveau") {
    actions.push(CommercialLeadAction.PlanReminder);
    if (action?.primaryKind !== "prepare-appointment") {
      actions.push(CommercialLeadAction.PlanAppointment);
    }
  }

  if (lead.quote) {
    if (quoteStatus === "brouillon") {
      actions.push(CommercialLeadAction.EditQuote);
    }
    actions.push(CommercialLeadAction.DownloadQuote);
    if (
      (quoteStatus === "signe" || paymentStatus === "partial") &&
      paymentStatus !== "paid"
    ) {
      actions.push(CommercialLeadAction.RecordPayment);
    }
  } else if (
    ["en_qualification", "a_recontacter", "devis_a_envoyer"].includes(
      lead.leadStatus,
    )
  ) {
    actions.push(CommercialLeadAction.CreateQuote);
  }

  actions.push(CommercialLeadAction.ViewHistory);

  if (lead.leadStatus === "a_repondu") {
    actions.push(CommercialLeadAction.ProcessResponse);
  }

  if (["en_qualification", "a_recontacter", "a_repondu"].includes(lead.leadStatus)) {
    actions.push(CommercialLeadAction.MarkLost);
  }

  if (lead.leadStatus === "devis_envoyé") {
    actions.push(CommercialLeadAction.MoveToRelance);
  }

  if (lead.leadStatus === "a_relancer") {
    actions.push(CommercialLeadAction.MarkLost);
  }

  return Array.from(new Set(actions))
    .filter((id) => supportsCommercialLeadAction(id, lead))
    .map((id) => COMMERCIAL_LEAD_ACTIONS[id]);
}

export function resolveCommercialLeadActionByPrimaryKind(
  primaryKind: QuickActionKind | undefined,
): CommercialLeadAction | null {
  switch (primaryKind) {
    case "call":
      return CommercialLeadAction.Call;
    case "create-quote":
      return CommercialLeadAction.CreateQuote;
    case "complete-quote":
      return CommercialLeadAction.CompleteQuote;
    case "send-quote":
      return CommercialLeadAction.SendQuote;
    case "quote-tracking":
      return CommercialLeadAction.QuoteTracking;
    case "process-response":
      return CommercialLeadAction.ProcessResponse;
    case "record-payment":
      return CommercialLeadAction.RecordPayment;
    case "mark-lost":
      return CommercialLeadAction.MarkLost;
    case "validate-follow-up":
      return CommercialLeadAction.ValidateFollowUp;
    case "prepare-reminder":
      return CommercialLeadAction.PlanReminder;
    case "prepare-appointment":
      return CommercialLeadAction.PlanAppointment;
    case "take-lead":
      return CommercialLeadAction.TakeLead;
    case "fix-phone":
      return CommercialLeadAction.FixPhone;
    case "view-history":
      return CommercialLeadAction.ViewHistory;
    default:
      return null;
  }
}
