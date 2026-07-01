import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { LeadsFilters } from "../model/lead.types";
import { getLeadById, getLeads } from "./lead.api";

export function useLeads(
  tenantId: string | undefined,
  page: number = 1,
  limit: number = 10,
  filters: LeadsFilters = {},
) {
  return useQuery({
    queryKey: tenantId
      ? queryKeys.leads.list(tenantId, { page, limit, filters })
      : ["leads", "disabled"],
    queryFn: () => getLeads(tenantId as string, page, limit, filters),
    enabled: Boolean(tenantId),
  });
}

export function useLead(
  tenantId: string | undefined,
  leadId: string | undefined,
) {
  return useQuery({
    queryKey:
      tenantId && leadId
        ? queryKeys.leads.detail(tenantId, leadId)
        : ["lead", "disabled"],
    queryFn: () => getLeadById(tenantId as string, leadId as string),
    enabled: Boolean(tenantId) && Boolean(leadId),
  });
}
