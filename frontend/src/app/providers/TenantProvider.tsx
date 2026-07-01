import { useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_TENANTS,
  TenantContext,
  type TenantContextValue,
} from "./TenantContext";

type TenantProviderProps = {
  children: ReactNode;
};

export function TenantProvider({ children }: TenantProviderProps) {
  const [currentTenantId, setCurrentTenantId] = useState(
    DEFAULT_TENANTS[0]?.id ?? "",
  );

  const value = useMemo<TenantContextValue>(() => {
    const currentTenant =
      DEFAULT_TENANTS.find((tenant) => tenant.id === currentTenantId) ??
      DEFAULT_TENANTS[0] ??
      null;

    return {
      tenants: DEFAULT_TENANTS,
      currentTenant,
      setCurrentTenantId,
    };
  }, [currentTenantId]);

  return (
    <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
  );
}
