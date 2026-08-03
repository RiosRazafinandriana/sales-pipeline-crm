import { useNavigate } from "react-router-dom";
import { routes } from "@/shared/constants/routes";
import { getDashboardPathForRole } from "@/shared/constants/navigation";

/**
 * Hook pour rediriger l'utilisateur vers le dashboard approprié selon son rôle
 * Utile pour la redirection après login ou pour les pages d'accueil
 */
export const useRedirectByRole = () => {
  const navigate = useNavigate();

  const redirectByRole = (role: string) => {
    navigate(getDashboardPathForRole(role) ?? routes.unauthorized, {
      replace: true,
    });
  };

  return { redirectByRole };
};
