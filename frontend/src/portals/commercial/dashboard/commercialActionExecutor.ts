import type { CommercialLeadAction } from "./commercialActionRegistry";
import { CommercialLeadAction as CommercialLeadActionId } from "./commercialActionRegistry";
import { cloneCommercialActionWithKind } from "./commercialActionRegistry";
import type {
  CommercialAction,
  CommercialLead,
  LeadStatus,
} from "./commercialDashboard.types";

export type CommercialActionExecutionContext = {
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

const NEW_LEAD_QUALIFYING_ACTIONS = new Set<CommercialLeadAction>([
  CommercialLeadActionId.Call,
  CommercialLeadActionId.SendMessage,
]);

async function qualifyNewLeadBeforeAction(
  actionId: CommercialLeadAction,
  context: CommercialActionExecutionContext,
): Promise<CommercialLead> {
  const { lead } = context;
  if (
    lead.leadStatus !== "nouveau" ||
    !NEW_LEAD_QUALIFYING_ACTIONS.has(actionId)
  ) {
    return lead;
  }

  await context.updateStatus(
    lead,
    "en_qualification",
    lead.id.startsWith("qa-"),
  );
  return { ...lead, leadStatus: "en_qualification" };
}

export async function executeCommercialLeadAction(
  actionId: CommercialLeadAction,
  context: CommercialActionExecutionContext,
): Promise<void> {
  const { action } = context;
  const lead = await qualifyNewLeadBeforeAction(actionId, context);

  switch (actionId) {
    case CommercialLeadActionId.Call:
      context.openCall(lead, action);
      return;
    case CommercialLeadActionId.SendMessage:
    case CommercialLeadActionId.SendConfirmation:
      context.openMessage(lead);
      return;
    case CommercialLeadActionId.TakeLead:
      await context.updateStatus(
        lead,
        "en_qualification",
        lead.id.startsWith("qa-"),
      );
      context.showToast(`${lead.company} est passé en qualification.`);
      return;
    case CommercialLeadActionId.FixPhone:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "fix-phone", "Corriger"),
      );
      return;
    case CommercialLeadActionId.PlanReminder:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-reminder",
          "Planifier",
        ),
      );
      return;
    case CommercialLeadActionId.RescheduleReminder:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-reminder",
          "Reporter",
        ),
      );
      return;
    case CommercialLeadActionId.PlanAppointment:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-appointment",
          "Planifier",
        ),
      );
      return;
    case CommercialLeadActionId.EditAppointment:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "prepare-appointment",
          "Modifier le rendez-vous",
        ),
      );
      return;
    case CommercialLeadActionId.CreateQuote:
      await context.openQuoteCreation(lead);
      return;
    case CommercialLeadActionId.CompleteQuote:
      context.openQuoteEdition(lead);
      return;
    case CommercialLeadActionId.SendQuote:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(action, "send-quote", "Envoyer"),
      );
      return;
    case CommercialLeadActionId.QuoteTracking:
      context.openDetails(lead);
      return;
    case CommercialLeadActionId.EditQuote:
      context.openQuoteEdition(lead);
      return;
    case CommercialLeadActionId.DownloadQuote:
      await context.downloadQuote(lead);
      return;
    case CommercialLeadActionId.ProcessResponse:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "process-response",
          "Lire et traiter",
        ),
      );
      return;
    case CommercialLeadActionId.RecordPayment:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "record-payment",
          "Enregistrer le paiement",
        ),
      );
      return;
    case CommercialLeadActionId.ValidateFollowUp:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "validate-follow-up",
          "Vérifier et envoyer",
        ),
      );
      return;
    case CommercialLeadActionId.MoveToRelance:
      await context.updateStatus(
        lead,
        "a_relancer",
        lead.id.startsWith("qa-"),
      );
      context.showToast(`${lead.company} a été déplacé en relance.`);
      return;
    case CommercialLeadActionId.ViewHistory:
      context.openDetails(lead);
      return;
    case CommercialLeadActionId.OpenDetails:
    case CommercialLeadActionId.AddComment:
      context.openDetails(lead);
      return;
    case CommercialLeadActionId.MarkLost:
      context.openDialog(
        lead,
        cloneCommercialActionWithKind(
          action,
          "mark-lost",
          "Classer comme perdu",
        ),
      );
      return;
    case CommercialLeadActionId.PreviewQuote:
      context.showToast("Aperçu du devis préparé côté frontend.");
      return;
    case CommercialLeadActionId.SearchContact:
      context.showToast("Recherche de contact préparée côté frontend.");
      return;
    case CommercialLeadActionId.Cancel:
      context.showToast("Action annulée côté frontend.");
      return;
  }
}
