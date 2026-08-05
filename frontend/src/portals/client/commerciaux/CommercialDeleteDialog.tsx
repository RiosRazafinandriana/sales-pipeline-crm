import { AlertCircle, LoaderCircle, Trash2, X } from "lucide-react";
import { useState } from "react";
import { getCommercialApiErrorMessage } from "@/entities/commercial/api/commercial.api";
import { useDeleteCommercial } from "@/entities/commercial/api/commercial.queries";
import type { Commercial } from "@/entities/commercial/model/commercial.types";
import { commercialFullName } from "@/entities/commercial/model/commercial.types";
import styles from "./commercialDialog.module.css";
import { useDialogEscape } from "./useDialogEscape";

type Props = {
  commercial: Commercial;
  onClose: () => void;
  onDeleted: (message: string) => void;
};

export function CommercialDeleteDialog({
  commercial,
  onClose,
  onDeleted,
}: Props) {
  const remove = useDeleteCommercial();
  const [confirmation, setConfirmation] = useState("");

  useDialogEscape(onClose, remove.isPending);

  const fullName = commercialFullName(commercial);
  const confirmed = confirmation.trim() === fullName;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!confirmed) return;

    try {
      await remove.mutateAsync(commercial.id);
      onDeleted(`${fullName} a été supprimé définitivement.`);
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
        onClick={() => !remove.isPending && onClose()}
      />
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="commercial-delete-title"
      >
        <header className={styles.header}>
          <div className={`${styles.title} ${styles.dangerTitle}`}>
            <span aria-hidden="true">
              <Trash2 size={19} />
            </span>
            <div>
              <h2 id="commercial-delete-title">Supprimer définitivement</h2>
              <p>{fullName}</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Fermer"
            disabled={remove.isPending}
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>

        <form className={styles.form} onSubmit={submit}>
          <div className={styles.scrollArea}>
            <div className={styles.danger}>
              <strong>Cette action est irréversible.</strong>
              <ul>
                <li>Le compte, ses accès et sa boîte mail connectée disparaissent.</li>
                <li>
                  L'historique des interactions est conservé mais ne sera plus
                  rattaché à ce commercial.
                </li>
                <li>
                  Pour bloquer l'accès sans perdre ce lien, préférez la
                  désactivation.
                </li>
              </ul>
            </div>

            <label className={styles.field}>
              <span>
                Pour confirmer, saisissez{" "}
                <span className={styles.confirmName}>{fullName}</span>
              </span>
              <input
                value={confirmation}
                autoFocus
                autoComplete="off"
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </label>
          </div>

          {remove.error && (
            <div className={styles.errorBanner} role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              {getCommercialApiErrorMessage(
                remove.error,
                "Le commercial n'a pas pu être supprimé.",
              )}
            </div>
          )}

          <footer className={styles.footer}>
            <button
              type="button"
              className={styles.cancel}
              disabled={remove.isPending}
              onClick={onClose}
            >
              Annuler
            </button>
            <button
              type="submit"
              className={styles.destroy}
              disabled={remove.isPending || !confirmed}
            >
              {remove.isPending && (
                <LoaderCircle
                  className={styles.spinner}
                  size={15}
                  aria-hidden="true"
                />
              )}
              Supprimer définitivement
            </button>
          </footer>
        </form>
      </section>
    </>
  );
}
