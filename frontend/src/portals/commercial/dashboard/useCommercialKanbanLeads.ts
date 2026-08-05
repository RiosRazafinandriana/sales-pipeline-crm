import { useQueries, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { queryKeys } from "@/shared/api/queryKeys"; // ⚠️ adapte le chemin si besoin
import { fetchCommercialKanbanLeadsByStatus } from "./commercialDashboard.api";
import { ALL_PIPELINE_STATUS_KEYS } from "./commercialDashboard.constants";
import type { CommercialLead } from "./commercialDashboard.types";

export interface UseCommercialKanbanLeadsResult {
  data: CommercialLead[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<CommercialLead[]>;
}

/**
 * L'endpoint /api/commercial/kanban/leads n'accepte qu'un seul statut par
 * requête : on déclenche donc une requête par colonne du kanban (une par
 * clé de STATUS_MAP), puis on combine les résultats en un seul tableau.
 *
 * `combine` (React Query v5+) mémorise le résultat combiné avec structural
 * sharing : `data` ne change de référence que si le contenu a réellement
 * changé, ce qui évite des re-rendus en boucle côté page (voir le state
 * "adjusted during render" dans CommercialDashboardPage.tsx).
 * Si ton projet est encore en React Query v4, dis-le moi, il faut adapter
 * (pas de `combine` disponible, il faudra memoiser à la main).
 */
export function useCommercialKanbanLeads(
  projectId: string | undefined,
): UseCommercialKanbanLeadsResult {
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQueries({
    queries: ALL_PIPELINE_STATUS_KEYS.map((status) => ({
      queryKey: queryKeys.leads.dashboard(projectId ?? "", { status }),
      queryFn: () =>
        fetchCommercialKanbanLeadsByStatus({
          projectId: projectId as string,
          status,
        }),
      enabled: Boolean(projectId),
      staleTime: 30_000,
    })),
    combine: (results) => {
      const apiLeads = results.flatMap((result) => result.data ?? []);

      return {
        data: apiLeads,
        isLoading: results.some((result) => result.isLoading),
        isError: results.some((result) => result.isError),
      };
    },
  });

  const refetch = useCallback(async () => {
    await Promise.all(
      ALL_PIPELINE_STATUS_KEYS.map((status) =>
        queryClient.invalidateQueries({
          queryKey: queryKeys.leads.dashboard(projectId ?? "", { status }),
        }),
      ),
    );

    return ALL_PIPELINE_STATUS_KEYS.flatMap(
      (status) =>
        queryClient.getQueryData<CommercialLead[]>(
          queryKeys.leads.dashboard(projectId ?? "", { status }),
        ) ?? [],
    );
  }, [projectId, queryClient]);
  return { data, isLoading, isError, refetch };
}
