import apiClient from "@/shared/api/apiClient";
import type {
  AutomationMetricsResponse,
  RangeValue,
} from "../model/automation.types";

export async function getAutomationLogs(
  tenantId: string,
  range: RangeValue,
): Promise<AutomationMetricsResponse> {
  const response = await apiClient.get<AutomationMetricsResponse>(
    "/api/automation-metrics",
    {
      params: { tenantId, range },
    },
  );

  return response.data;
}
