import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getDashboardStats } from "./activity.api";

export function useDashboardStats(projectId: string | undefined) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.stats.dashboard(projectId)
      : ["dashboard", "stats", "disabled"],
    queryFn: () => getDashboardStats(projectId as string),
    enabled: Boolean(projectId),
  });
}
