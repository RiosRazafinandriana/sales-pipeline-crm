import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { RangeValue } from "../model/automation.types";
import { getAutomationLogs } from "./automation.api";

export function useAutomationLogs(
  tenantId: string | undefined,
  range: RangeValue,
) {
  return useQuery({
    queryKey: tenantId
      ? queryKeys.automations.logs(tenantId, range)
      : ["automations", "logs", "disabled", range],
    queryFn: () => getAutomationLogs(tenantId as string, range),
    enabled: Boolean(tenantId),
  });
}
