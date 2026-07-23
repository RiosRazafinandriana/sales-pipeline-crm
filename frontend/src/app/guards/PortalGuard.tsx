import { Navigate } from "react-router-dom";
import { ScaleLoader } from "react-spinners";
import { appConfig } from "@/app/config/app.config";
import { useAuth } from "@/features/auth/session/useAuth";
import { ROLES } from "@/shared/constants/roles";
import { routes } from "@/shared/constants/routes";

/**
 * PortalGuard redirige vers le dashboard approprié selon le rôle
 * S'affiche APRÈS AuthGuard qui protège l'accès
 */
export function PortalGuard() {
  const { user, loading, isAuthenticated } = useAuth();

  // Afficher un loader pendant le chargement
  if (loading) {
    return (
      <div className="loaderOverlay">
        <ScaleLoader color="var(--brand-gold-light)" />
      </div>
    );
  }

  // Si pas authentifié, rediriger vers login
  if (!isAuthenticated || !user) {
    return <Navigate to={routes.login} replace />;
  }

  // Rediriger selon le rôle
  if (user.role === ROLES.admin) {
    return <Navigate to={appConfig.defaultAdminPath} replace />;
  }

  if (user.role === ROLES.commercial) {
    return <Navigate to={appConfig.defaultCommercialPath} replace />;
  }

  if (user.role === ROLES.client) {
    return <Navigate to={appConfig.defaultClientPath} replace />;
  }

  // Rôle invalide
  return <Navigate to={routes.unauthorized} replace />;
}
