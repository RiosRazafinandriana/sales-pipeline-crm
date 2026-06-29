// LoginForm.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../../config/supabaseClient";
import styles from "./LoginForm.module.css";
import logo from "../../../public/monetiq_flow_logo.png";
import { getUserRole } from "../../context/authRole";

export default function LoginForm() {
  const [email, setEmail] = useState("test@exemple.com");
  const [password, setPassword] = useState("mdp123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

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

    if (!data.user) {
      setError("Impossible de recuperer l'utilisateur connecte.");
      setLoading(false);
      return;
    }

    const role = await getUserRole(data.user.id);
    console.log("Connecte :", data.user);
    console.log("Role :", role);

    setLoading(false);

    if (role === "admin") {
      navigate("/admin");
    } else if (role === "client") {
      navigate("/dashboard");
    } else {
      navigate("/unauthorized");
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
