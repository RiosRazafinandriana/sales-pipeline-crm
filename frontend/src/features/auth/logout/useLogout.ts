import { useNavigate } from "react-router-dom";
import { supabase } from "@/shared/api/supabaseClient";
import { routes } from "@/shared/constants/routes";

export function useLogout() {
  const navigate = useNavigate();

  return async function logout() {
    await supabase.auth.signOut();
    navigate(routes.login, { replace: true });
  };
}
