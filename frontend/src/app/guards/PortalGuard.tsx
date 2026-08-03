import { Navigate } from "react-router-dom";
import { useAuth } from "@/features/auth/session/useAuth";
import { getDashboardPathForRole } from "@/shared/constants/navigation";
import { routes } from "@/shared/constants/routes";

/**
 * PortalGuard redirige vers le dashboard approprié selon le rôle
 * S'affiche APRÈS AuthGuard qui protège l'accès
 */
export function PortalGuard() {
  const { user, loading, isAuthenticated } = useAuth();

  // Afficher un loader pendant le chargement
  if (loading) {
    return null;
  }

  // Si pas authentifié, rediriger vers login
  if (!isAuthenticated || !user) {
    return <Navigate to={routes.login} replace />;
  }

  // Rediriger selon le rôle
  return <Navigate to={getDashboardPathForRole(user.role)} replace />;
}
