import apiClient from "@/shared/api/apiClient";
import type { DashboardStats } from "../model/activity.types";

type KpiDashboardApiResponse = {
  success: boolean;
  data: DashboardStats;
};

export async function getDashboardStats(
  projectId: string,
): Promise<DashboardStats> {
  const response = await apiClient.get<KpiDashboardApiResponse>(
    "/api/kpi/dashboard",
    { params: { projectId } },
  );

  if (!response.data.success) {
    throw new Error("La récupération des statistiques a échoué");
  }

  return response.data.data;
}
