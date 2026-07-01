import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/features/auth/session/useAuth";
import type { Permission } from "@/shared/constants/permissions";
import { roleHasPermission } from "@/shared/constants/permissions";
import { routes } from "@/shared/constants/routes";

type PermissionGuardProps = {
  children?: ReactNode;
  allowedRoles?: string[];
  permissions?: Permission[];
};

export function PermissionGuard({
  children,
  allowedRoles,
  permissions,
}: PermissionGuardProps) {
  const { role } = useAuth();

  const hasRole = !allowedRoles || allowedRoles.includes(role ?? "");
  const hasPermissions =
    !permissions ||
    permissions.every((permission) => roleHasPermission(role, permission));

  if (!hasRole || !hasPermissions) {
    return <Navigate to={routes.unauthorized} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
