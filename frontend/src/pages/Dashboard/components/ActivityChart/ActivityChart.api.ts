import apiClient from "../../../../config/apiClient";

export type RangeValue = "today" | "this_week" | "7_days";

export type AutomationSeries = {
  scenarioName: string;
  data: number[];
};

export type AutomationMetricsResponse = {
  labels: string[];
  series: AutomationSeries[];
};

export async function getAutomationMetrics(
  range: RangeValue,
  signal?: AbortSignal,
): Promise<AutomationMetricsResponse> {
  const response = await apiClient.get<AutomationMetricsResponse>(
    "/api/automation-metrics",
    {
      params: { range },
      signal,
    },
  );

  return response.data;
}
