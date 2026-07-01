import { createContext } from "react";
import type { Tenant } from "@/entities/tenant/model/tenant.types";

export const DEFAULT_TENANTS: Tenant[] = [
  {
    id: "celebrations",
    initial: "C",
    name: "Celebrations Voyages",
    detail: "Domaine client",
  },
  {
    id: "elegances",
    initial: "L",
    name: "Les Elegances",
    detail: "Domaine client",
  },
];

export type TenantContextValue = {
  tenants: Tenant[];
  currentTenant: Tenant | null;
  setCurrentTenantId: (tenantId: string) => void;
};

export const TenantContext = createContext<TenantContextValue>({
  tenants: DEFAULT_TENANTS,
  currentTenant: DEFAULT_TENANTS[0] ?? null,
  setCurrentTenantId: () => undefined,
});
