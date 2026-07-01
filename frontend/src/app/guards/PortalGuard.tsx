import { Navigate } from "react-router-dom";
import { appConfig } from "@/app/config/app.config";
import { useAuth } from "@/features/auth/session/useAuth";
import { ROLES } from "@/shared/constants/roles";
import { routes } from "@/shared/constants/routes";

export function PortalGuard() {
  const { role } = useAuth();

  if (role === ROLES.admin) {
    return <Navigate to={appConfig.defaultAdminPath} replace />;
  }

  if (role === ROLES.commercial) {
    return <Navigate to={appConfig.defaultCommercialPath} replace />;
  }

  if (role === ROLES.client) {
    return <Navigate to={appConfig.defaultClientPath} replace />;
  }

  return <Navigate to={routes.unauthorized} replace />;
}
