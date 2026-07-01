import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getCurrentTenant, getTenants } from "./tenant.api";

export function useTenants() {
  return useQuery({
    queryKey: queryKeys.tenants.all,
    queryFn: getTenants,
  });
}

export function useCurrentTenantQuery() {
  return useQuery({
    queryKey: queryKeys.tenants.current,
    queryFn: getCurrentTenant,
  });
}
