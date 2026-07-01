// LoginForm.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../config/supabaseClient";
import styles from "./LoginForm.module.css";
import logo from "/monetiq_flow_logo.png";
import { useAuth } from "../../context/useAuth";

export default function LoginForm() {
  const [email, setEmail] = useState("test@exemple.com");
  const [password, setPassword] = useState("mdp123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { session, loading: authLoading, role } = useAuth();

  useEffect(() => {
    if (!session || authLoading) return;

    if (role === "admin") {
      navigate("/admin", { replace: true });
    } else if (role === "client") {
      navigate("/dashboard", { replace: true });
    } else {
      navigate("/unauthorized", { replace: true });
    }
  }, [authLoading, navigate, role, session]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (loginError) {
      setError(loginError.message);
      setLoading(false);
      return;
    }

    if (!data.session) {
      setError("Impossible de recuperer l'utilisateur connecte.");
      setLoading(false);
      return;
    }
  };

  return (
    <div className={styles.screen}>
      <div className={styles.card}>
        <div className={styles.logoWrap}>
          <div className={styles.logoBox}>
            <img src={logo} alt="Logo" />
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
              required
            />
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button type="submit" className={styles.submitBtn} disabled={loading}>
            {loading ? "Connexion…" : "Se connecter"}
          </button>
        </form>
      </div>
    </div>
  );
}
