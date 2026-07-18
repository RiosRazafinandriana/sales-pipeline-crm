import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getQualifiedLeadsDashboard } from "./leads.api";

export function useQualifiedLeadsDashboard(
  projectId: string | undefined,
  page = 1,
  limit = 10,
  search?: string,
) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.leads.dashboard(projectId, { page, limit, search })
      : ["qualified-leads", "dashboard", "disabled"],
    queryFn: () => {
      if (!projectId) {
        throw new Error("Le projet est requis pour charger le dashboard");
      }

      return getQualifiedLeadsDashboard(projectId, page, limit, search);
    },
    enabled: Boolean(projectId),
  });
}
