import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/shared/api/supabaseClient";
import { extractRoleFromSession } from "@/features/auth/session/authSession";
import { useAuth } from "@/features/auth/session/useAuth";
import { ROLES } from "@/shared/constants/roles";
import { routes } from "@/shared/constants/routes";
import styles from "./LoginPage.module.css";
import logo from "/monetiq_flow_logo.png";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();
  const { user, loading: sessionLoading, isAuthenticated } = useAuth();

  const redirectToDashboard = useCallback(
    (role?: string | null) => {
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
    },
    [navigate],
  );

  useEffect(() => {
    if (sessionLoading) {
      return;
    }

    if (isAuthenticated && user) {
      redirectToDashboard(user.role);
    }
  }, [sessionLoading, isAuthenticated, user, redirectToDashboard]);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) {
        setError(loginError.message);
        return;
      }

      if (!data.session) {
        setError("Impossible de créer la session utilisateur.");
        return;
      }

      const userRole = extractRoleFromSession(data.session);

      if (!userRole || userRole === "authenticated") {
        setError(
          "Votre compte n'a pas de rôle assigné. Veuillez contacter un administrateur.",
        );

        await supabase.auth.signOut();
        return;
      }

      redirectToDashboard(userRole);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Une erreur s'est produite";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.screen}>
      <div className={styles.card}>
        <div className={styles.logoWrap}>
          <div className={styles.logoBox}>
            <img src={logo} alt="Logo Monetiq Flow" />
          </div>
        </div>

        <h2 className={styles.title}>Connexion</h2>
        <p className={styles.sub}>Accès réservé aux employés</p>

        <form onSubmit={handleLogin}>
          <div className={styles.field}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="prenom@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || sessionLoading}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="password">Mot de passe</label>
            <input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading || sessionLoading}
              required
            />
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={loading || sessionLoading}
          >
            {loading
              ? "Connexion…"
              : sessionLoading
                ? "Chargement…"
                : "Se connecter"}
          </button>
        </form>
      </div>
    </div>
  );
}
