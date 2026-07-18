import { useNavigate } from "react-router-dom";
import { routes } from "@/shared/constants/routes";
import { useAuth } from "../session/useAuth";

export function useLogout() {
  const navigate = useNavigate();
  const { logout: closeSession } = useAuth();

  return async function logout() {
    try {
      await closeSession();
    } catch {
      // La session locale est supprimée même si le backend est indisponible.
    }

    navigate(routes.login, { replace: true });
  };
}
