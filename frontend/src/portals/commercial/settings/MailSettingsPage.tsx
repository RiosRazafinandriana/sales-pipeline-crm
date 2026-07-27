import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  LoaderCircle,
  Mail,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  useDisconnectMailAccount,
  useGoogleAuthorization,
  useMailAccount,
} from "@/features/mail-account/api/mailAccount.queries";
import { getMailApiErrorMessage } from "@/features/mail-account/api/mailAccount.api";
import { SettingsTabs } from "./SettingsTabs";
import styles from "./MailSettingsPage.module.css";

function formatConnectionDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";

  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function MailSettingsPage() {
  const [searchParams] = useSearchParams();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const accountQuery = useMailAccount();
  const authorization = useGoogleAuthorization();
  const disconnect = useDisconnectMailAccount();
  const callbackStatus = searchParams.get("status");

  const connectGoogle = async () => {
    try {
      const authorizationUrl = await authorization.mutateAsync();
      window.location.assign(authorizationUrl);
    } catch {
      // L'erreur de mutation est affichée dans la page.
    }
  };

  const disconnectGoogle = async () => {
    try {
      await disconnect.mutateAsync();
      setConfirmDisconnect(false);
    } catch {
      // L'erreur de mutation est affichée dans la page.
    }
  };

  const actionError = authorization.error ?? disconnect.error;

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Paramètres</span>
          <h1>Compte e-mail</h1>
          <p>Gérez l’adresse utilisée pour les envois commerciaux.</p>
        </div>
        {accountQuery.data?.connected && (
          <Link className={styles.composeLink} to="/commercial/mail/new">
            <Mail size={16} aria-hidden="true" />
            Nouveau message
          </Link>
        )}
      </header>

      <SettingsTabs />

      {callbackStatus === "connected" && (
        <div className={styles.successBanner} role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>Le compte Gmail est connecté.</span>
        </div>
      )}

      {callbackStatus === "error" && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>La connexion Google n’a pas abouti. Réessayez.</span>
        </div>
      )}

      {actionError && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>
            {getMailApiErrorMessage(
              actionError,
              "L’action n’a pas pu être effectuée.",
            )}
          </span>
        </div>
      )}

      <div className={styles.settingsGrid}>
        <section className={styles.accountSection}>
          <div className={styles.sectionHeading}>
            <div>
              <h2>Fournisseur connecté</h2>
              <p>Une seule autorisation suffit pour les prochains envois.</p>
            </div>
            <ShieldCheck size={20} aria-hidden="true" />
          </div>

          {accountQuery.isLoading && (
            <div className={styles.loadingState} aria-live="polite">
              <LoaderCircle
                className={styles.spinner}
                size={20}
                aria-hidden="true"
              />
              Vérification du compte…
            </div>
          )}

          {accountQuery.isError && (
            <div className={styles.accountError} role="alert">
              <AlertCircle size={20} aria-hidden="true" />
              <div>
                <strong>Compte indisponible</strong>
                <span>
                  {getMailApiErrorMessage(
                    accountQuery.error,
                    "Impossible de récupérer le compte e-mail.",
                  )}
                </span>
              </div>
            </div>
          )}

          {accountQuery.data && (
            <article className={styles.providerRow}>
              <span className={styles.providerIcon}>
                <Mail size={21} aria-hidden="true" />
              </span>

              <div className={styles.providerIdentity}>
                <span className={styles.providerName}>Google Gmail</span>
                {accountQuery.data.connected ? (
                  <>
                    <strong>{accountQuery.data.email}</strong>
                    <small>
                      Connecté le{" "}
                      {formatConnectionDate(accountQuery.data.connectedAt)}
                    </small>
                  </>
                ) : (
                  <>
                    <strong>Aucun compte connecté</strong>
                    <small>Autorisation Gmail requise</small>
                  </>
                )}
              </div>

              <span
                className={`${styles.status} ${
                  accountQuery.data.connected
                    ? styles.statusConnected
                    : styles.statusDisconnected
                }`}
              >
                {accountQuery.data.connected ? "Connecté" : "Non connecté"}
              </span>

              <div className={styles.providerActions}>
                {accountQuery.data.connected ? (
                  confirmDisconnect ? (
                    <>
                      <button
                        className={styles.cancelButton}
                        type="button"
                        onClick={() => setConfirmDisconnect(false)}
                      >
                        Annuler
                      </button>
                      <button
                        className={styles.dangerButton}
                        type="button"
                        disabled={disconnect.isPending}
                        onClick={disconnectGoogle}
                      >
                        {disconnect.isPending ? (
                          <LoaderCircle
                            className={styles.spinner}
                            size={15}
                            aria-hidden="true"
                          />
                        ) : (
                          <Trash2 size={15} aria-hidden="true" />
                        )}
                        Confirmer
                      </button>
                    </>
                  ) : (
                    <button
                      className={styles.disconnectButton}
                      type="button"
                      onClick={() => setConfirmDisconnect(true)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      Déconnecter
                    </button>
                  )
                ) : (
                  <button
                    className={styles.connectButton}
                    type="button"
                    disabled={authorization.isPending}
                    onClick={connectGoogle}
                  >
                    {authorization.isPending ? (
                      <LoaderCircle
                        className={styles.spinner}
                        size={16}
                        aria-hidden="true"
                      />
                    ) : (
                      <Link2 size={16} aria-hidden="true" />
                    )}
                    Connecter Google
                    <ExternalLink size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          )}
        </section>

        <aside className={styles.securitySection}>
          <ShieldCheck size={22} aria-hidden="true" />
          <h2>Accès limité</h2>
          <p>
            Monetiq Flow demande uniquement l’autorisation d’envoyer des
            messages depuis cette adresse.
          </p>
          <span>Lecture de la boîte non autorisée</span>
        </aside>
      </div>
    </section>
  );
}
