import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { RangeValue } from "../model/automation.types";
import { getAutomationLogs, getAutomationSummary } from "./automation.api";

export function useAutomationLogs(
  projectId: string | undefined,
  range: RangeValue,
) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.automations.logs(projectId, range)
      : ["automations", "logs", "disabled", range],
    queryFn: () => getAutomationLogs(projectId as string, range),
    enabled: Boolean(projectId),
  });
}

export function useAutomationSummary(
  projectId: string | undefined,
  range: RangeValue,
) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.automations.summary(projectId, range)
      : ["automations", "summary", "disabled", range],
    queryFn: () => getAutomationSummary(projectId as string, range),
    enabled: Boolean(projectId),
  });
}
