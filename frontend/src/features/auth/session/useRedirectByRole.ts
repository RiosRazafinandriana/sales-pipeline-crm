import { useNavigate } from "react-router-dom";
import { ROLES } from "@/shared/constants/roles";
import { routes } from "@/shared/constants/routes";

/**
 * Hook pour rediriger l'utilisateur vers le dashboard approprié selon son rôle
 * Utile pour la redirection après login ou pour les pages d'accueil
 */
export const useRedirectByRole = () => {
  const navigate = useNavigate();

  const redirectByRole = (role: string) => {
    switch (role) {
      case ROLES.admin:
        navigate(routes.adminDashboard, { replace: true });
        break;
      case ROLES.commercial:
        navigate(routes.commercialDashboard, { replace: true });
        break;
      case ROLES.client:
        navigate(routes.clientDashboard, { replace: true });
        break;
      default:
        navigate(routes.unauthorized, { replace: true });
    }
  };

  return { redirectByRole };
};
