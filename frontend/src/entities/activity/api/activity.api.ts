import apiClient from "@/shared/api/apiClient";
import type { ApiStats, DashboardStats } from "../model/activity.types";

type ApiStatsResponse = {
  success: boolean;
  data: {
    stats: ApiStats;
  };
};

type ApiNewLeadsCountResponse = {
  success: boolean;
  data: {
    total: number;
    evolutionPercentage: number;
    chartPoints: number[];
  };
};

type ApiCommerciauxCountResponse = {
  success: boolean;
  data: number;
};

export async function getDashboardStats(
  tenantId: string,
): Promise<DashboardStats> {
  const [devisRes, newLeadsRes, commerciauxRes] = await Promise.all([
    apiClient.get<ApiStatsResponse>("/api/devis", { params: { tenantId } }),
    apiClient.get<ApiNewLeadsCountResponse>(
      "/api/leadscvqualifier/new/count",
      { params: { tenantId } },
    ),
    apiClient.get<ApiCommerciauxCountResponse>("/api/utilisateurs/count", {
      params: { tenantId },
    }),
  ]);

  const devisResult = devisRes.data;
  const newLeadsResult = newLeadsRes.data;
  const commerciauxCount = commerciauxRes.data;

  if (!devisResult.success || !newLeadsResult.success) {
    throw new Error("La récupération des statistiques a échoué");
  }

  return {
    stats: devisResult.data.stats,
    newLead: newLeadsResult.data,
    commerciauxCount: commerciauxCount.data ?? 0,
  };
}
