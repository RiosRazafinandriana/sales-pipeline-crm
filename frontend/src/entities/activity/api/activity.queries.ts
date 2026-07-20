import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getDashboardStats } from "./activity.api";

export function useDashboardStats(projectId: string | undefined) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.stats.dashboard(projectId)
      : ["dashboard", "stats", "disabled"],
    queryFn: () => {
      if (!projectId) {
        throw new Error("Le projet est requis pour charger les KPI");
      }

      return getDashboardStats(projectId);
    },
    enabled: Boolean(projectId),
  });
}
