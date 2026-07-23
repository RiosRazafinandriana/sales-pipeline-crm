import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { ScaleLoader } from "react-spinners";
import { useAuth } from "@/features/auth/session/useAuth";
import { routes } from "@/shared/constants/routes";

type AuthGuardProps = {
  children?: ReactNode;
};

/**
 * Composant de protection des routes
 * Vérifie que l'utilisateur est authentifié et sa session est chargée
 * Sinon, redirige vers la page de login ou affiche un loader
 */
export function AuthGuard({ children }: AuthGuardProps) {
  const { loading, isAuthenticated, error } = useAuth();

  // Affiche un loader pendant le chargement de la session
  if (loading) {
    return (
      <div className="loaderOverlay">
        <ScaleLoader color="var(--brand-gold-light)" />
      </div>
    );
  }

  // Si une erreur s'est produite, redirige vers login
  if (error || !isAuthenticated) {
    return <Navigate to={routes.login} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
