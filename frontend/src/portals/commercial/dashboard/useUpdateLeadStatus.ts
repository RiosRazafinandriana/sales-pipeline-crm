import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyCommercialKanbanTransition } from "./commercialDashboard.api";

interface UpdateLeadParams {
  leadId: string;
  status: string;
  commercialId: string;
}

export function useUpdateLeadStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, status, commercialId }: UpdateLeadParams) => {
      if (status === "en_qualification") {
        return applyCommercialKanbanTransition({
          column: "nouveau",
          transition: "nouveau - en_qualification",
          leadId,
          commercialId,
        });
      }

      if (status === "a_recontacter") {
        return applyCommercialKanbanTransition({
          column: "en_qualification",
          transition: "en_qualification - a_recontacter",
          leadId,
          commercialId,
        });
      }

      return Promise.resolve({
        success: true,
        message: "Mise à jour traitée côté frontend.",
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
