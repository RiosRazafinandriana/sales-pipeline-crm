import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getDashboardStats } from "./activity.api";

export function useDashboardStats(tenantId: string | undefined) {
  return useQuery({
    queryKey: tenantId
      ? queryKeys.stats.dashboard(tenantId)
      : ["dashboard", "stats", "disabled"],
    queryFn: () => getDashboardStats(tenantId as string),
    enabled: Boolean(tenantId),
  });
}
