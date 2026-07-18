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
  projectId: string,
): Promise<DashboardStats> {
  const [devisRes, newLeadsRes, commerciauxRes] = await Promise.all([
    apiClient.get<ApiStatsResponse>("/api/devis", { params: { projectId } }),
    apiClient.get<ApiNewLeadsCountResponse>(
      "/api/leadscvqualifier/new/count",
      { params: { projectId } },
    ),
    apiClient.get<ApiCommerciauxCountResponse>("/api/utilisateurs/count", {
      params: { projectId },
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
