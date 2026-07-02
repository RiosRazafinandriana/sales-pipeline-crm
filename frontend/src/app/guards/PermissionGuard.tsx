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

/**
 * Composant de protection basé sur les rôles et permissions
 * Vérifie que l'utilisateur a le rôle et les permissions requis
 */
export function PermissionGuard({
  children,
  allowedRoles,
  permissions,
}: PermissionGuardProps) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to={routes.login} replace />;
  }

  const hasRole = !allowedRoles || allowedRoles.includes(user.role);
  const hasPermissions =
    !permissions ||
    permissions.every((permission) => roleHasPermission(user.role, permission));

  if (!hasRole || !hasPermissions) {
    return <Navigate to={routes.unauthorized} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
