import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addCommentaire,
  getCommentairesByLead,
} from "./commercialDashboard.api";

export function useAddCommentaire() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, contenu }: { leadId: string; contenu: string }) =>
      addCommentaire(leadId, contenu),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["commentaires", variables.leadId],
      });
    },
  });
}

export function useCommentaires(leadId: string) {
  return useQuery({
    queryKey: ["commentaires", leadId],
    queryFn: () => getCommentairesByLead(leadId),
    enabled: !!leadId,
  });
}
