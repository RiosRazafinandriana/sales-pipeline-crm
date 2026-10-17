import type {
  CommercialAction,
  CommercialLead,
  LeadStatus,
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

export type CommercialLeadActionDefinition = {
  id: CommercialLeadAction;
  label: string;
  primaryKind?: QuickActionKind;
  aliases: string[];
  surfaces: CommercialLeadActionSurface[];
  backendKey: string;
  requiresLock?: boolean;
  requiresPhone?: boolean;
  requiresEmail?: boolean;
  requiresQuote?: boolean;
  requiresAppointment?: boolean;
  requiresLeadOwner?: boolean;
};

export type CommercialLeadActionSurface = "card" | "details" | "menu";

export type CommercialLeadActionContext = {
  lead: CommercialLead;
  action: CommercialAction;
  openCall: (lead: CommercialLead, action: CommercialAction) => void;
  openDialog: (lead: CommercialLead, action: CommercialAction) => void;
  openMessage: (lead: CommercialLead) => void;
  openQuoteCreation: (lead: CommercialLead) => void | Promise<void>;
  openQuoteEdition: (lead: CommercialLead) => void;
  downloadQuote: (lead: CommercialLead) => void | Promise<void>;
  updateStatus: (
    lead: CommercialLead,
    status: LeadStatus,
    simulate: boolean,
  ) => void | Promise<void>;
  openDetails: (lead: CommercialLead) => void;
  showToast: (message: string) => void;
};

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
    requiresEmail: true,
  },
  [CommercialLeadAction.PlanReminder]: {
    id: CommercialLeadAction.PlanReminder,
    label: "Planifier un rappel",
    aliases: ["planifier un rappel", "programmer une relance", "reporter"],
    surfaces: ["details", "menu"],
    backendKey: "lead.reminder.plan",
    primaryKind: "prepare-reminder",
    requiresLock: true,
  },
  [CommercialLeadAction.RescheduleReminder]: {
    id: CommercialLeadAction.RescheduleReminder,
    label: "Reporter le rappel",
    aliases: ["reporter le rappel", "reporter"],
    surfaces: ["details", "menu"],
    backendKey: "lead.reminder.reschedule",
    primaryKind: "prepare-reminder",
    requiresLock: true,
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
    requiresLock: true,
  },
  [CommercialLeadAction.EditAppointment]: {
    id: CommercialLeadAction.EditAppointment,
    label: "Modifier le rendez-vous",
    aliases: ["modifier le rendez-vous", "modifier le rdv"],
    surfaces: ["details", "menu"],
    backendKey: "lead.appointment.edit",
    requiresLock: true,
    requiresAppointment: true,
  },
  [CommercialLeadAction.TakeLead]: {
    id: CommercialLeadAction.TakeLead,
    label: "Prendre en charge",
    aliases: ["prendre en charge", "prendre", "traiter"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.assign.self",
    requiresLeadOwner: true,
  },
  [CommercialLeadAction.FixPhone]: {
    id: CommercialLeadAction.FixPhone,
    label: "Corriger le numéro",
    aliases: ["corriger le numéro", "corriger", "numéro"],
    surfaces: ["details", "menu"],
    backendKey: "lead.phone.fix",
    requiresPhone: true,
  },
  [CommercialLeadAction.CreateQuote]: {
    id: CommercialLeadAction.CreateQuote,
    label: "Créer un devis",
    primaryKind: "create-quote",
    aliases: ["créer un devis", "creer un devis", "continuer le devis"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.create",
    requiresLock: true,
    requiresLeadOwner: true,
  },
  [CommercialLeadAction.CompleteQuote]: {
    id: CommercialLeadAction.CompleteQuote,
    label: "Continuer le devis",
    aliases: ["continuer le devis", "compléter le devis"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.complete",
    requiresQuote: true,
    requiresLock: true,
  },
  [CommercialLeadAction.SendQuote]: {
    id: CommercialLeadAction.SendQuote,
    label: "Envoyer le devis",
    aliases: ["envoyer le devis", "transmettre le devis"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.send",
    requiresQuote: true,
    requiresLock: true,
  },
  [CommercialLeadAction.QuoteTracking]: {
    id: CommercialLeadAction.QuoteTracking,
    label: "Voir le suivi",
    aliases: ["voir le suivi", "suivi"],
    surfaces: ["card", "details", "menu"],
    backendKey: "quote.tracking",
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
    requiresQuote: true,
    requiresLock: true,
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
    requiresQuote: true,
    requiresLock: true,
  },
  [CommercialLeadAction.ValidateFollowUp]: {
    id: CommercialLeadAction.ValidateFollowUp,
    label: "Vérifier et envoyer",
    aliases: ["vérifier et envoyer", "verifier et envoyer"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.followup.validate",
    requiresLock: true,
  },
  [CommercialLeadAction.MoveToRelance]: {
    id: CommercialLeadAction.MoveToRelance,
    label: "À relancer",
    aliases: ["à relancer", "a relancer", "relancer"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.quote.move_to_relance",
    requiresQuote: true,
    requiresLock: true,
  },
  [CommercialLeadAction.EditQuote]: {
    id: CommercialLeadAction.EditQuote,
    label: "Modifier le devis",
    aliases: ["modifier le devis", "éditer le devis", "editer le devis"],
    surfaces: ["details", "menu"],
    backendKey: "quote.edit",
    requiresQuote: true,
    requiresLock: true,
  },
  [CommercialLeadAction.DownloadQuote]: {
    id: CommercialLeadAction.DownloadQuote,
    label: "Télécharger le devis",
    aliases: ["télécharger", "telecharger", "télécharger le pdf"],
    surfaces: ["details", "menu"],
    backendKey: "quote.download",
    requiresQuote: true,
  },
  [CommercialLeadAction.ViewHistory]: {
    id: CommercialLeadAction.ViewHistory,
    label: "Voir l’historique",
    primaryKind: "view-history",
    aliases: ["voir l’historique", "voir l'historique", "historique", "suivi"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.history.view",
  },
  [CommercialLeadAction.OpenDetails]: {
    id: CommercialLeadAction.OpenDetails,
    label: "Ouvrir la fiche",
    aliases: ["ouvrir la fiche", "fiche"],
    surfaces: ["card", "details", "menu"],
    backendKey: "lead.details.open",
  },
  [CommercialLeadAction.MarkLost]: {
    id: CommercialLeadAction.MarkLost,
    label: "Classer comme perdu",
    aliases: ["classer comme perdu", "perdu"],
    surfaces: ["details", "menu"],
    backendKey: "lead.status.lost",
    primaryKind: "mark-lost",
    requiresLock: true,
  },
  [CommercialLeadAction.AddComment]: {
    id: CommercialLeadAction.AddComment,
    label: "Ajouter un commentaire",
    aliases: ["ajouter un commentaire", "commentaire"],
    surfaces: ["details", "menu"],
    backendKey: "lead.comment.add",
  },
  [CommercialLeadAction.SearchContact]: {
    id: CommercialLeadAction.SearchContact,
    label: "Rechercher un contact",
    aliases: ["rechercher un autre contact", "rechercher un contact"],
    surfaces: ["details", "menu"],
    backendKey: "lead.contact.search",
  },
  [CommercialLeadAction.SendConfirmation]: {
    id: CommercialLeadAction.SendConfirmation,
    label: "Envoyer une confirmation",
    aliases: ["envoyer une confirmation", "confirmation"],
    surfaces: ["details", "menu"],
    backendKey: "lead.appointment.confirm",
    requiresAppointment: true,
  },
  [CommercialLeadAction.PreviewQuote]: {
    id: CommercialLeadAction.PreviewQuote,
    label: "Prévisualiser",
    aliases: ["prévisualiser", "previsualiser"],
    surfaces: ["details", "menu"],
    backendKey: "quote.preview",
    requiresQuote: true,
  },
  [CommercialLeadAction.Cancel]: {
    id: CommercialLeadAction.Cancel,
    label: "Annuler",
    aliases: ["annuler"],
    surfaces: ["details", "menu"],
    backendKey: "action.cancel",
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

export async function executeCommercialLeadAction(
  actionId: CommercialLeadAction,
  context: CommercialLeadActionContext,
): Promise<void> {
  const { action, lead } = context;

  switch (actionId) {
    case CommercialLeadAction.Call:
      context.openCall(lead, action);
      return;
    case CommercialLeadAction.SendMessage:
    case CommercialLeadAction.SendConfirmation:
      context.openMessage(lead);
      return;
    case CommercialLeadAction.TakeLead:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "take-lead", "Prendre en charge"),
      );
      return;
    case CommercialLeadAction.FixPhone:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "fix-phone", "Corriger"),
      );
      return;
    case CommercialLeadAction.PlanReminder:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-reminder",
          "Planifier",
        ),
      );
      return;
    case CommercialLeadAction.PlanAppointment:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-appointment",
          "Planifier",
        ),
      );
      return;
    case CommercialLeadAction.RescheduleReminder:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-reminder",
          "Reporter",
        ),
      );
      return;
    case CommercialLeadAction.EditAppointment:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-appointment",
          "Modifier le rendez-vous",
        ),
      );
      return;
    case CommercialLeadAction.CreateQuote:
      await context.openQuoteCreation(lead);
      return;
    case CommercialLeadAction.CompleteQuote:
      context.openQuoteEdition(lead);
      return;
    case CommercialLeadAction.SendQuote:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "send-quote", "Envoyer"),
      );
      return;
    case CommercialLeadAction.QuoteTracking:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "quote-tracking", "Voir le suivi"),
      );
      return;
    case CommercialLeadAction.EditQuote:
      context.openQuoteEdition(lead);
      return;
    case CommercialLeadAction.DownloadQuote:
      await context.downloadQuote(lead);
      return;
    case CommercialLeadAction.ProcessResponse:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "process-response", "Lire et traiter"),
      );
      return;
    case CommercialLeadAction.RecordPayment:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "record-payment",
          "Enregistrer le paiement",
        ),
      );
      return;
    case CommercialLeadAction.ValidateFollowUp:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "validate-follow-up", "Vérifier et envoyer"),
      );
      return;
    case CommercialLeadAction.MoveToRelance:
      context.updateStatus(lead, "a_relancer", lead.id.startsWith("qa-"));
      return;
    case CommercialLeadAction.ViewHistory:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "view-history",
          "Voir l’historique",
        ),
      );
      return;
    case CommercialLeadAction.OpenDetails:
    case CommercialLeadAction.AddComment:
      context.openDetails(lead);
      return;
    case CommercialLeadAction.MarkLost:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "mark-lost",
          "Classer comme perdu",
        ),
      );
      return;
    case CommercialLeadAction.PreviewQuote:
      context.showToast("Aperçu du devis préparé côté frontend.");
      return;
    case CommercialLeadAction.SearchContact:
      context.showToast("Recherche de contact préparée côté frontend.");
      return;
    case CommercialLeadAction.Cancel:
      context.showToast("Action annulée côté frontend.");
      return;
  }
}
