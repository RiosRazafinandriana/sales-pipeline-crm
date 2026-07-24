import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateUser } from "./commercialDashboard.api";

interface UpdateLeadParams {
  leadId: string;
  status: string;
}

export function useUpdateLeadStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, status }: UpdateLeadParams) =>
      updateUser(leadId, status),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leads"] });
    },
    onError: (error) => {
      console.error("Erreur lors de la mise à jour du statut :", error);
    },
  });
}
