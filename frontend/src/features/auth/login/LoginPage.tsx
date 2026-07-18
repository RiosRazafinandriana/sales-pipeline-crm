import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useProject } from "@/app/providers/useProject";
import { clearStoredProjectId } from "@/entities/project/lib/projectSelectionStorage";
import { useAuth } from "@/features/auth/session/useAuth";
import { ProjectSelectionModal } from "@/features/project-selection/ProjectSelectionModal";
import { ROLES } from "@/shared/constants/roles";
import { routes } from "@/shared/constants/routes";
import styles from "./LoginPage.module.css";
import logo from "/monetiq_flow_logo.png";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const {
    user,
    login,
    loading: authLoading,
    isAuthenticated,
    error: authError,
  } = useAuth();
  const {
    projects,
    currentProject,
    loading: projectsLoading,
    error: projectsError,
    selectProject,
  } = useProject();

  const clientHasNoProject =
    isAuthenticated &&
    user?.role === ROLES.client &&
    !projectsLoading &&
    !projectsError &&
    projects.length === 0;
  const showProjectSelection =
    isAuthenticated &&
    user?.role === ROLES.client &&
    !projectsLoading &&
    projects.length > 1 &&
    !currentProject;
  const displayedError =
    formError ||
    projectsError ||
    (clientHasNoProject
      ? "Aucun projet actif n'est associé à ce compte."
      : null) ||
    (!isAuthenticated ? authError : null);
  const loading = submitting || authLoading || projectsLoading;
  const credentialsInvalid = Boolean(
    formError || (!isAuthenticated && authError),
  );

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user) return;

    if (user.role === ROLES.client) {
      if (projectsLoading || !currentProject) return;
      navigate(routes.clientDashboard, { replace: true });
      return;
    }

    if (user.role === ROLES.admin) {
      navigate(routes.adminDashboard, { replace: true });
      return;
    }

    if (user.role === ROLES.commercial) {
      navigate(routes.commercialDashboard, { replace: true });
      return;
    }

    navigate(routes.unauthorized, { replace: true });
  }, [
    authLoading,
    currentProject,
    isAuthenticated,
    navigate,
    projectsLoading,
    user,
  ]);

  useEffect(() => {
    if (displayedError) errorRef.current?.focus();
  }, [displayedError]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      const currentUser = await login({
        email: email.trim(),
        password,
      });
      clearStoredProjectId(currentUser.id);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Une erreur s'est produite";
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    setFormError(
      "Pour réinitialiser votre mot de passe, contactez votre administrateur.",
    );
  };

  return (
    <main className={styles.screen}>
      <div className={styles.flowBackground} aria-hidden="true">
        <span className={`${styles.flowGlow} ${styles.flowGlowPrimary}`} />
        <span className={`${styles.flowGlow} ${styles.flowGlowSecondary}`} />

        <svg
          className={styles.flowLines}
          viewBox="0 0 1600 1000"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <path
            className={`${styles.flowLine} ${styles.flowLinePrimary}`}
            d="M-160 790 C170 610 330 880 650 750 C970 620 1030 280 1325 310 C1490 327 1650 470 1760 395"
          />
          <path
            className={`${styles.flowLine} ${styles.flowLineSecondary}`}
            d="M-130 835 C210 670 355 955 710 805 C1050 660 1085 345 1390 370 C1550 383 1650 505 1760 475"
          />
          <path
            className={`${styles.flowLine} ${styles.flowLineSoft}`}
            d="M-190 235 C145 85 355 270 555 430 C790 618 1010 660 1230 500 C1450 340 1585 135 1760 205"
          />
          <path
            className={`${styles.flowLine} ${styles.flowLineFine}`}
            d="M-80 965 C250 760 430 850 665 650 C900 450 1110 165 1380 210 C1530 235 1650 325 1740 275"
          />
        </svg>

        <span className={`${styles.flowParticle} ${styles.flowParticleOne}`} />
        <span className={`${styles.flowParticle} ${styles.flowParticleTwo}`} />
        <span className={`${styles.flowParticle} ${styles.flowParticleThree}`} />
        <span className={`${styles.flowParticle} ${styles.flowParticleFour}`} />
      </div>

      <section className={styles.marketing} aria-label="Monetiq Flow">
        <div className={styles.brandLockup}>
          <span className={styles.brandLogoFrame} aria-hidden="true">
            <img src={logo} alt="" className={styles.brandLogo} />
          </span>
          <p className={styles.brandName}>
            Monetiq <span>Flow</span>
          </p>
        </div>

        <div className={styles.welcome}>
          <h1>
            Bienvenue sur
            <span>Monetiq Flow</span>
          </h1>
          <hr className={styles.accentLine} />
          <p>
            Pilotez la performance. Fluidifiez vos opérations.
            <br />
            Prenez des décisions éclairées, chaque jour.
          </p>
        </div>
      </section>

      <section className={styles.loginCard} aria-labelledby="login-title">
        <div className={styles.formPanel}>
          <span className={styles.cardLogoFrame}>
            <img
              src={logo}
              alt="Monetiq Flow"
              className={styles.cardLogo}
            />
          </span>

          <h2 id="login-title">
            Connectez-vous à votre
            <span>espace de travail</span>
          </h2>

          <form
            className={styles.form}
            onSubmit={handleLogin}
            aria-busy={loading}
          >
            <div className={styles.field}>
              <label htmlFor="email">Adresse e-mail</label>
              <div
                className={`${styles.inputShell} ${
                  credentialsInvalid ? styles.inputShellError : ""
                }`}
              >
                <Mail size={25} aria-hidden="true" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="exemple@monetiqflow.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={loading}
                  aria-invalid={credentialsInvalid}
                  aria-describedby={displayedError ? "login-error" : undefined}
                  required
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="password">Mot de passe</label>
              <div
                className={`${styles.inputShell} ${
                  credentialsInvalid ? styles.inputShellError : ""
                }`}
              >
                <LockKeyhole size={25} aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Votre mot de passe"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                  aria-invalid={credentialsInvalid}
                  aria-describedby={displayedError ? "login-error" : undefined}
                  required
                />
                <button
                  className={styles.visibilityButton}
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={loading}
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff size={25} aria-hidden="true" />
                  ) : (
                    <Eye size={25} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className={styles.forgotRow}>
              <button type="button" onClick={handleForgotPassword}>
                Mot de passe oublié ?
              </button>
            </div>

            {displayedError && (
              <div
                ref={errorRef}
                id="login-error"
                className={styles.error}
                role="alert"
                aria-live="assertive"
                tabIndex={-1}
              >
                <AlertCircle size={19} aria-hidden="true" />
                <span>{displayedError}</span>
              </div>
            )}

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading || isAuthenticated}
            >
              {loading && (
                <LoaderCircle
                  className={styles.spinner}
                  size={23}
                  aria-hidden="true"
                />
              )}
              <span>
                {projectsLoading && isAuthenticated
                  ? "Chargement des projets…"
                  : loading
                    ? "Connexion…"
                    : "Se connecter"}
              </span>
            </button>

            <div className={styles.secureNote}>
              <ShieldCheck size={25} aria-hidden="true" />
              <span>Connexion sécurisée</span>
            </div>
          </form>
        </div>
      </section>

      {showProjectSelection && (
        <ProjectSelectionModal
          projects={projects}
          onSelect={selectProject}
        />
      )}
    </main>
  );
}
