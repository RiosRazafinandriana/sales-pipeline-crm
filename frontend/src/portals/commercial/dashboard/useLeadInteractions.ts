import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { addCommentaire, getLeadInteractions } from "./commercialDashboard.api";

export function useAddCommentaire() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, contenu }: { leadId: string; contenu: string }) =>
      addCommentaire(leadId, contenu),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.interactions.byLead(variables.leadId),
      });
    },
  });
}

export function useLeadInteractions(leadId: string) {
  return useQuery({
    queryKey: queryKeys.interactions.byLead(leadId),
    queryFn: () => getLeadInteractions(leadId),
    enabled: Boolean(leadId) && !leadId.startsWith("qa-"),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
}
