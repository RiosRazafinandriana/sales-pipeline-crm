import {
  AlertCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  X,
} from "lucide-react";
import { useState } from "react";
import { getCommercialApiErrorMessage } from "@/entities/commercial/api/commercial.api";
import { useResetCommercialPassword } from "@/entities/commercial/api/commercial.queries";
import type { Commercial } from "@/entities/commercial/model/commercial.types";
import { commercialFullName } from "@/entities/commercial/model/commercial.types";
import styles from "./commercialDialog.module.css";
import { useDialogEscape } from "./useDialogEscape";

type Props = {
  commercial: Commercial;
  onClose: () => void;
  onSaved: (message: string) => void;
};

const PASSWORD_MIN_LENGTH = 8;

export function CommercialPasswordDialog({
  commercial,
  onClose,
  onSaved,
}: Props) {
  const reset = useResetCommercialPassword();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);

  useDialogEscape(onClose, reset.isPending);

  const fullName = commercialFullName(commercial);
  const mismatch = confirmation.length > 0 && confirmation !== password;
  const submittable =
    password.length >= PASSWORD_MIN_LENGTH && confirmation === password;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!submittable) return;

    try {
      await reset.mutateAsync({ id: commercial.id, password });
      onSaved(`Le mot de passe de ${fullName} a été réinitialisé.`);
      onClose();
    } catch {
      // L'erreur de mutation est affichée dans le dialogue.
    }
  };

  return (
    <>
      <button
        type="button"
        className={styles.backdrop}
        aria-label="Fermer la fenêtre"
        onClick={() => !reset.isPending && onClose()}
      />
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="commercial-password-title"
      >
        <header className={styles.header}>
          <div className={styles.title}>
            <span aria-hidden="true">
              <KeyRound size={19} />
            </span>
            <div>
              <h2 id="commercial-password-title">Réinitialiser le mot de passe</h2>
              <p>{fullName}</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Fermer"
            disabled={reset.isPending}
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>

        <form className={styles.form} onSubmit={submit}>
          <div className={styles.scrollArea}>
            <p className={styles.warning}>
              <AlertTriangle size={16} aria-hidden="true" />
              <span>
                {fullName} sera déconnecté et devra se reconnecter avec ce
                nouveau mot de passe. Pensez à le lui communiquer.
              </span>
            </p>

            <div className={styles.field}>
              <span>Nouveau mot de passe</span>
              <span className={styles.passwordField}>
                <input
                  type={visible ? "text" : "password"}
                  value={password}
                  minLength={PASSWORD_MIN_LENGTH}
                  maxLength={72}
                  required
                  autoFocus
                  autoComplete="new-password"
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className={styles.passwordToggle}
                  aria-label={
                    visible
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  onClick={() => setVisible((current) => !current)}
                >
                  {visible ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </span>
              <span className={styles.hint}>8 caractères minimum.</span>
            </div>

            <label className={styles.field}>
              <span>Confirmation</span>
              <input
                type={visible ? "text" : "password"}
                value={confirmation}
                required
                autoComplete="new-password"
                onChange={(event) => setConfirmation(event.target.value)}
              />
              {mismatch && (
                <span className={styles.hint} role="status">
                  Les deux mots de passe ne correspondent pas.
                </span>
              )}
            </label>
          </div>

          {reset.error && (
            <div className={styles.errorBanner} role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              {getCommercialApiErrorMessage(
                reset.error,
                "Le mot de passe n'a pas pu être réinitialisé.",
              )}
            </div>
          )}

          <footer className={styles.footer}>
            <button
              type="button"
              className={styles.cancel}
              disabled={reset.isPending}
              onClick={onClose}
            >
              Annuler
            </button>
            <button
              type="submit"
              className={styles.submit}
              disabled={reset.isPending || !submittable}
            >
              {reset.isPending && (
                <LoaderCircle
                  className={styles.spinner}
                  size={15}
                  aria-hidden="true"
                />
              )}
              Réinitialiser
            </button>
          </footer>
        </form>
      </section>
    </>
  );
}
