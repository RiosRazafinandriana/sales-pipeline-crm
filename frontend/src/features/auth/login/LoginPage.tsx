import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  TrendingUp,
  Workflow,
} from "lucide-react";
import { useProject } from "@/app/providers/useProject";
import { clearStoredProjectId } from "@/entities/project/lib/projectSelectionStorage";
import { useAuth } from "@/features/auth/session/useAuth";
import { ProjectSelectionModal } from "@/features/project-selection/ProjectSelectionModal";
import { ApiError } from "@/shared/api/apiError";
import { NO_ACTIVE_PROJECT_CODE } from "@/shared/auth/authErrors";
import {
  getDashboardPathForRole,
  isProjectScopedRole,
} from "@/shared/constants/navigation";
import { ThemeToggle } from "@/shared/ui/ThemeToggle/ThemeToggle";
import styles from "./LoginPage.module.css";
import logo from "/monetiq_flow_logo.png";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const {
    user,
    login,
    loading: authLoading,
    isAuthenticated,
    error: authError,
    errorCode: authErrorCode,
  } = useAuth();
  const {
    projects,
    currentProject,
    loading: projectsLoading,
    error: projectsError,
    selectProject,
  } = useProject();

  const hasProjectAccess = isProjectScopedRole(user?.role);
  const userHasNoProject =
    isAuthenticated &&
    hasProjectAccess &&
    !projectsLoading &&
    !projectsError &&
    projects.length === 0;
  const showProjectSelection =
    isAuthenticated &&
    hasProjectAccess &&
    !projectsLoading &&
    projects.length > 1 &&
    !currentProject;
  const displayedError =
    formError ||
    projectsError ||
    (userHasNoProject
      ? "Aucun projet actif n'est associé à ce compte."
      : null) ||
    (!isAuthenticated ? authError : null);
  const noActiveProject =
    formErrorCode === NO_ACTIVE_PROJECT_CODE ||
    (!isAuthenticated && authErrorCode === NO_ACTIVE_PROJECT_CODE);
  const loading = submitting || authLoading || projectsLoading;
  const credentialsInvalid = Boolean(
    !noActiveProject && (formError || (!isAuthenticated && authError)),
  );

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user) return;

    if (isProjectScopedRole(user.role)) {
      if (projectsLoading || !currentProject) return;
      navigate(getDashboardPathForRole(user.role), { replace: true });
      return;
    }

    navigate(getDashboardPathForRole(user.role), { replace: true });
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
    setFormErrorCode(null);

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
      setFormErrorCode(error instanceof ApiError ? (error.code ?? null) : null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    setFormErrorCode(null);
    setFormError(
      "Pour réinitialiser votre mot de passe, contactez votre administrateur.",
    );
  };

  return (
    <main className={styles.screen}>
      <div className={styles.themeControl}>
        <ThemeToggle />
      </div>

      <section className={styles.brandPanel} aria-label="Monetiq Flow">
        <div className={styles.brandContent}>
          <div className={styles.brandLockup}>
            <span className={styles.brandLogoFrame}>
              <img src={logo} alt="" className={styles.brandLogo} />
            </span>
            <div>
              <p className={styles.brandName}>
                Monetiq <span>Flow</span>
              </p>
              <small>Centre de pilotage commercial</small>
            </div>
          </div>

          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>
              <TrendingUp size={15} aria-hidden="true" />
              Performance commerciale
            </span>
            <h1>
              Transformez chaque opportunité en
              <span> prochaine action.</span>
            </h1>
            <p>
              Priorisez vos prospects, orchestrez vos relances et pilotez votre
              croissance depuis un espace unique.
            </p>
          </div>

          <div className={styles.benefits}>
            <div>
              <Workflow size={20} aria-hidden="true" />
              <span>
                <strong>Flux organisé</strong>
                Une vue claire de chaque étape commerciale.
              </span>
            </div>
            <div>
              <ArrowUpRight size={20} aria-hidden="true" />
              <span>
                <strong>Priorités visibles</strong>
                Les actions à fort impact remontent immédiatement.
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.loginPanel} aria-labelledby="login-title">
        <div className={styles.formPanel}>
          <div className={styles.mobileBrand}>
            <img src={logo} alt="" />
            <span>Monetiq Flow</span>
          </div>

          <span className={styles.formEyebrow}>
            {noActiveProject ? "Accès au portail" : "Bienvenue"}
          </span>
          <h2 id="login-title">
            {noActiveProject
              ? "Vous n’avez actuellement aucun projet actif"
              : "Connectez-vous à votre espace de travail"}
          </h2>
          <p className={styles.formIntro}>
            {noActiveProject
              ? "Votre compte est reconnu, mais aucun projet actif ne lui est actuellement associé. Contactez la personne chargée de vos accès."
              : "Retrouvez votre activité et vos prochaines actions commerciales."}
          </p>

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
                <Mail size={19} aria-hidden="true" />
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
              <div className={styles.labelRow}>
                <label htmlFor="password">Mot de passe</label>
                <button type="button" onClick={handleForgotPassword}>
                  Mot de passe oublié ?
                </button>
              </div>
              <div
                className={`${styles.inputShell} ${
                  credentialsInvalid ? styles.inputShellError : ""
                }`}
              >
                <LockKeyhole size={19} aria-hidden="true" />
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
                    <EyeOff size={19} aria-hidden="true" />
                  ) : (
                    <Eye size={19} aria-hidden="true" />
                  )}
                </button>
              </div>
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
                <AlertCircle size={18} aria-hidden="true" />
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
                  size={20}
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
              {!loading && <ArrowUpRight size={18} aria-hidden="true" />}
            </button>

            <div className={styles.secureNote}>
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Connexion sécurisée et données protégées</span>
            </div>
          </form>
        </div>
      </section>

      {showProjectSelection && (
        <ProjectSelectionModal projects={projects} onSelect={selectProject} />
      )}
    </main>
  );
}
