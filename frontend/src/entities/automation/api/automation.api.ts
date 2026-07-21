import apiClient from "@/shared/api/apiClient";
import type {
  AutomationMetricsResponse,
  AutomationSummaryResponse,
  RangeValue,
} from "../model/automation.types";

export async function getAutomationLogs(
  projectId: string,
  range: RangeValue,
): Promise<AutomationMetricsResponse> {
  const response = await apiClient.get<AutomationMetricsResponse>(
    "/api/automation-metrics",
    {
      params: { projectId, range },
    },
  );

  return response.data;
}

export async function getAutomationSummary(
  projectId: string,
  range: RangeValue,
): Promise<AutomationSummaryResponse> {
  const response = await apiClient.get<AutomationSummaryResponse>(
    "/api/automation-metrics/summary",
    {
      params: { projectId, range },
    },
  );

  return response.data;
}
