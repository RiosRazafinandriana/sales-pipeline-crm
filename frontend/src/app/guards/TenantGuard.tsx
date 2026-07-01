import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useTenant } from "@/app/providers/useTenant";
import { routes } from "@/shared/constants/routes";

type TenantGuardProps = {
  children?: ReactNode;
};

export function TenantGuard({ children }: TenantGuardProps) {
  const { currentTenant } = useTenant();

  if (!currentTenant) return <Navigate to={routes.unauthorized} replace />;

  return children ? <>{children}</> : <Outlet />;
}
