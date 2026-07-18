import { useContext } from "react";
import { AuthContext } from "./AuthContext";

/**
 * Hook pour accéder aux informations d'authentification et de session
 * @returns La session utilisateur gérée par le backend.
 */
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }

  return context;
};
