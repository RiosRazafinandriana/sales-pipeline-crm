import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import type { LeadsFilters } from "../model/lead.types";
import { getLeadById, getLeads } from "./lead.api";

export function useLeads(
  projectId: string | undefined,
  page: number = 1,
  limit: number = 10,
  filters: LeadsFilters = {},
) {
  return useQuery({
    queryKey: projectId
      ? queryKeys.leads.list(projectId, { page, limit, filters })
      : ["leads", "disabled"],
    queryFn: () => getLeads(projectId as string, page, limit, filters),
    enabled: Boolean(projectId),
  });
}

export function useLead(
  projectId: string | undefined,
  leadId: string | undefined,
) {
  return useQuery({
    queryKey:
      projectId && leadId
        ? queryKeys.leads.detail(projectId, leadId)
        : ["lead", "disabled"],
    queryFn: () => getLeadById(projectId as string, leadId as string),
    enabled: Boolean(projectId) && Boolean(leadId),
  });
}
