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

  const hasProjectAccess =
    user?.role === ROLES.client || user?.role === ROLES.commercial;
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
  const loading = submitting || authLoading || projectsLoading;
  const credentialsInvalid = Boolean(
    formError || (!isAuthenticated && authError),
  );

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user) return;

    if (user.role === ROLES.client || user.role === ROLES.commercial) {
      if (projectsLoading || !currentProject) return;
      navigate(
        user.role === ROLES.client
          ? routes.clientDashboard
          : routes.commercialDashboard,
        { replace: true },
      );
      return;
    }

    if (user.role === ROLES.admin) {
      navigate(routes.adminDashboard, { replace: true });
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
        <span className={styles.flowGrid} />
        <span className={styles.flowVignette} />
        <span className={`${styles.flowGlow} ${styles.flowGlowPrimary}`} />
        <span className={`${styles.flowGlow} ${styles.flowGlowSecondary}`} />

        <svg
          className={styles.flowNetwork}
          viewBox="0 0 1600 1000"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <defs>
            <linearGradient id="flow-cyan" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#0878d8" stopOpacity="0" />
              <stop offset="0.38" stopColor="#08a8f4" stopOpacity="0.72" />
              <stop offset="0.7" stopColor="#20d6d0" stopOpacity="0.82" />
              <stop offset="1" stopColor="#73f4d8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="flow-gold" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#f7b72d" stopOpacity="0" />
              <stop offset="0.5" stopColor="#ffd36b" stopOpacity="0.78" />
              <stop offset="1" stopColor="#20d6d0" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="flow-node" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#e8fffb" />
              <stop offset="0.32" stopColor="#20d6d0" />
              <stop offset="1" stopColor="#08a8f4" stopOpacity="0" />
            </radialGradient>
            <filter id="flow-packet-glow" x="-300%" y="-300%" width="700%" height="700%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g className={styles.flowRails}>
            <path
              className={`${styles.flowRail} ${styles.flowRailCore}`}
              d="M-120 930 C165 755 330 890 555 740 C795 580 845 470 1055 440 C1280 408 1385 150 1730 118"
            />
            <path
              className={`${styles.flowRail} ${styles.flowRailSecondary}`}
              d="M-110 1000 C170 820 365 840 575 690 C810 522 900 555 1090 414 C1280 272 1460 410 1740 238"
            />
            <path
              className={`${styles.flowRail} ${styles.flowRailSoft}`}
              d="M-140 785 C150 680 340 850 615 690 C830 565 1000 688 1200 566 C1425 430 1515 250 1740 298"
            />
            <path
              className={`${styles.flowRail} ${styles.flowRailFine}`}
              d="M-90 650 C210 540 380 735 660 625 C900 530 1030 370 1250 390 C1455 410 1570 250 1740 180"
            />
          </g>

          <g className={styles.flowNodes}>
            <g className={styles.flowNode} transform="translate(555 740)">
              <circle className={styles.flowNodeHalo} r="24" />
              <circle className={styles.flowNodeRing} r="10" />
              <circle className={styles.flowNodeCore} r="4" />
            </g>
            <g
              className={`${styles.flowNode} ${styles.flowNodeDelayed}`}
              transform="translate(1055 440)"
            >
              <circle className={styles.flowNodeHalo} r="28" />
              <circle className={styles.flowNodeRing} r="11" />
              <circle className={styles.flowNodeCore} r="4" />
            </g>
            <g
              className={`${styles.flowNode} ${styles.flowNodeGold}`}
              transform="translate(1280 272)"
            >
              <circle className={styles.flowNodeHalo} r="19" />
              <circle className={styles.flowNodeRing} r="8" />
              <circle className={styles.flowNodeCore} r="3.5" />
            </g>
          </g>

          <g className={styles.valuePackets} filter="url(#flow-packet-glow)">
            <circle className={styles.valuePacket} r="4.5">
              <animateMotion
                dur="9s"
                repeatCount="indefinite"
                path="M-120 930 C165 755 330 890 555 740 C795 580 845 470 1055 440 C1280 408 1385 150 1730 118"
              />
            </circle>
            <circle className={styles.valuePacket} r="3.5">
              <animateMotion
                begin="-4.8s"
                dur="11.5s"
                repeatCount="indefinite"
                path="M-110 1000 C170 820 365 840 575 690 C810 522 900 555 1090 414 C1280 272 1460 410 1740 238"
              />
            </circle>
            <circle className={`${styles.valuePacket} ${styles.valuePacketGold}`} r="4">
              <animateMotion
                begin="-2.4s"
                dur="12.5s"
                repeatCount="indefinite"
                path="M-140 785 C150 680 340 850 615 690 C830 565 1000 688 1200 566 C1425 430 1515 250 1740 298"
              />
            </circle>
            <circle className={styles.valuePacket} r="2.8">
              <animateMotion
                begin="-7.2s"
                dur="14s"
                repeatCount="indefinite"
                path="M-90 650 C210 540 380 735 660 625 C900 530 1030 370 1250 390 C1455 410 1570 250 1740 180"
              />
            </circle>
          </g>
        </svg>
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
