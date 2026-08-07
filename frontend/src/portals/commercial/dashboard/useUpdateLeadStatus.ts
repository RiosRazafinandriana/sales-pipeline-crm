import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyCommercialKanbanTransition } from "./commercialDashboard.api";
import {
  getCommercialKanbanTransition,
  isValidKanbanEntityId,
  type CommercialTransitionPayload,
} from "./commercialKanbanTransitions";
import type { LeadStatus } from "./commercialDashboard.types";

interface UpdateLeadParams {
  leadId: string;
  currentStatus: LeadStatus;
  status: LeadStatus;
  commercialId: string;
  quoteId?: string;
  payload?: CommercialTransitionPayload;
}

export function useUpdateLeadStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      currentStatus,
      status,
      commercialId,
      quoteId,
      payload,
    }: UpdateLeadParams) => {
      const transition = getCommercialKanbanTransition(currentStatus, status);
      if (!transition) {
        throw new Error(
          `La transition ${currentStatus} → ${status} n’est pas disponible.`,
        );
      }

      const resolvedQuoteId = payload?.quoteId ?? quoteId;
      if (
        transition.requiresQuote &&
        !isValidKanbanEntityId(resolvedQuoteId)
      ) {
        throw new Error(
          "Cette transition nécessite un devis actif correctement enregistré.",
        );
      }

      return applyCommercialKanbanTransition({
        column: transition.column,
        transition: transition.transition,
        leadId,
        commercialId,
        quoteId: resolvedQuoteId,
        noteAppel: payload?.noteAppel,
        noteRappel: payload?.noteRappel,
        dureeAppel: payload?.dureeAppel,
        recontactDate: payload?.recontactDate,
        statutCommunication: payload?.statutCommunication,
        responseContent: payload?.responseContent,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (error) => {
      console.error("Erreur lors de la mise à jour du statut :", error);
    },
  });
}
