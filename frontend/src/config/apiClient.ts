import axios from "axios";
import { supabase } from "./supabaseClient";

const VITE_API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const apiClient = axios.create({
  baseURL: VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    console.log("--- INTERCEPTEUR AXIOS DECLENCHE ---");

    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    //console.log("Session Supabase trouvée :", session);
    if (error) console.error("Erreur Supabase session :", error);

    if (session && session.access_token && !error) {
      console.log("TOKEEEN", session?.access_token);
      config.headers.Authorization = `Bearer ${session.access_token}`;
      console.log("Header Authorization injecté avec succès !");
    } else {
      console.warn("Pas de token injecté : session manquante ou invalide.");
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (
      error.response &&
      (error.response.status === 401 || error.response.status === 403)
    ) {
      console.warn(
        "Session expirée ou droits insuffisants, déconnexion forcée...",
      );

      await supabase.auth.signOut();

      window.location.href = "/login";
    }

    return Promise.reject(error);
  },
);

export default apiClient;
