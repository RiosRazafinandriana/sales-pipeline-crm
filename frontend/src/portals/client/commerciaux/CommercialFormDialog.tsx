import { AlertCircle, Eye, EyeOff, LoaderCircle, UserCog, X } from "lucide-react";
import { useState } from "react";
import { useProject } from "@/app/providers/useProject";
import { getCommercialApiErrorMessage } from "@/entities/commercial/api/commercial.api";
import {
  useCreateCommercial,
  useUpdateCommercial,
} from "@/entities/commercial/api/commercial.queries";
import type {
  Commercial,
  UpdateCommercialInput,
} from "@/entities/commercial/model/commercial.types";
import { commercialFullName } from "@/entities/commercial/model/commercial.types";
import styles from "./commercialDialog.module.css";
import { useDialogEscape } from "./useDialogEscape";

type Props = {
  commercial: Commercial | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

type ProjectOption = {
  id: string;
  name: string;
  archived: boolean;
};

const PASSWORD_MIN_LENGTH = 8;

/**
 * Options du sélecteur de projets.
 *
 * `/api/projects` ne renvoie que les projets actifs. Sans la fusion avec les
 * projets déjà affectés, éditer un commercial rattaché à un projet archivé le
 * désaffecterait silencieusement à l'enregistrement.
 */
function buildProjectOptions(
  activeProjects: { id: string; name: string }[],
  assigned: { id: string; name: string }[],
): ProjectOption[] {
  const options = activeProjects.map((project) => ({
    id: project.id,
    name: project.name,
    archived: false,
  }));
  const known = new Set(options.map((option) => option.id));

  assigned.forEach((project) => {
    if (!known.has(project.id)) {
      options.push({ id: project.id, name: project.name, archived: true });
    }
  });

  return options.sort((left, right) => left.name.localeCompare(right.name, "fr"));
}

export function CommercialFormDialog({ commercial, onClose, onSaved }: Props) {
  const isEdit = commercial !== null;
  const { projects } = useProject();
  const create = useCreateCommercial();
  const update = useUpdateCommercial();

  const [firstName, setFirstName] = useState(commercial?.firstName ?? "");
  const [lastName, setLastName] = useState(commercial?.lastName ?? "");
  const [email, setEmail] = useState(commercial?.email ?? "");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [projectIds, setProjectIds] = useState<string[]>(
    commercial?.projects.map((project) => project.id) ?? [],
  );

  const pending = create.isPending || update.isPending;
  useDialogEscape(onClose, pending);

  const options = buildProjectOptions(projects, commercial?.projects ?? []);
  const error = create.error ?? update.error;

  const toggleProject = (projectId: string) => {
    setProjectIds((current) =>
      current.includes(projectId)
        ? current.filter((id) => id !== projectId)
        : [...current, projectId],
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    const trimmed = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
    };
    if (!trimmed.firstName || !trimmed.lastName || !trimmed.email) return;
    if (!isEdit && password.length < PASSWORD_MIN_LENGTH) return;

    try {
      if (commercial) {
        // On n'envoie que ce qui a changé : l'email déclenche une déconnexion
        // côté commercial, inutile de la provoquer sans raison.
        const changes: UpdateCommercialInput = {
          ...(trimmed.firstName !== commercial.firstName && {
            firstName: trimmed.firstName,
          }),
          ...(trimmed.lastName !== commercial.lastName && {
            lastName: trimmed.lastName,
          }),
          ...(trimmed.email !== commercial.email && { email: trimmed.email }),
          projectIds,
        };
        await update.mutateAsync({ id: commercial.id, input: changes });
        onSaved(`${commercialFullName(commercial)} a été mis à jour.`);
      } else {
        await create.mutateAsync({ ...trimmed, password, projectIds });
        onSaved(
          `${trimmed.firstName} ${trimmed.lastName} peut désormais se connecter.`,
        );
      }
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
        onClick={() => !pending && onClose()}
      />
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="commercial-form-title"
      >
        <header className={styles.header}>
          <div className={styles.title}>
            <span aria-hidden="true">
              <UserCog size={19} />
            </span>
            <div>
              <h2 id="commercial-form-title">
                {isEdit ? "Modifier le commercial" : "Nouveau commercial"}
              </h2>
              <p>
                {isEdit
                  ? "Coordonnées et projets accessibles."
                  : "Identifiants de connexion et projets accessibles."}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Fermer"
            disabled={pending}
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </header>

        <form className={styles.form} onSubmit={submit}>
          <div className={styles.scrollArea}>
            <div className={styles.twoColumns}>
              <label className={styles.field}>
                <span>Prénom</span>
                <input
                  value={firstName}
                  maxLength={80}
                  required
                  autoFocus
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </label>
              <label className={styles.field}>
                <span>Nom</span>
                <input
                  value={lastName}
                  maxLength={80}
                  required
                  onChange={(event) => setLastName(event.target.value)}
                />
              </label>
            </div>

            <label className={styles.field}>
              <span>Adresse email</span>
              <input
                type="email"
                value={email}
                maxLength={160}
                required
                autoComplete="off"
                onChange={(event) => setEmail(event.target.value)}
              />
              <span className={styles.hint}>
                Elle sert d'identifiant de connexion.
              </span>
            </label>

            {!isEdit && (
              <div className={styles.field}>
                <span>Mot de passe</span>
                <span className={styles.passwordField}>
                  <input
                    type={passwordVisible ? "text" : "password"}
                    value={password}
                    minLength={PASSWORD_MIN_LENGTH}
                    maxLength={72}
                    required
                    autoComplete="new-password"
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    aria-label={
                      passwordVisible
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                    onClick={() => setPasswordVisible((visible) => !visible)}
                  >
                    {passwordVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </span>
                <span className={styles.hint}>
                  8 caractères minimum. Communiquez-le au commercial, il pourra
                  s'en servir dès maintenant.
                </span>
              </div>
            )}

            <div className={styles.projects}>
              <div className={styles.projectsHeader}>
                <span>Projets accessibles</span>
                <span className={styles.hint}>
                  {projectIds.length === 0
                    ? "Aucun projet"
                    : `${projectIds.length} sélectionné${projectIds.length > 1 ? "s" : ""}`}
                </span>
              </div>

              {options.length === 0 ? (
                <p className={styles.hint}>
                  Aucun projet disponible. Le commercial pourra se connecter mais
                  ne verra aucune donnée.
                </p>
              ) : (
                <div className={styles.projectsList}>
                  {options.map((option) => (
                    <label key={option.id} className={styles.projectOption}>
                      <input
                        type="checkbox"
                        checked={projectIds.includes(option.id)}
                        onChange={() => toggleProject(option.id)}
                      />
                      <span>{option.name}</span>
                      {option.archived && (
                        <span className={styles.archivedTag}>Archivé</span>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className={styles.errorBanner} role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              {getCommercialApiErrorMessage(
                error,
                "Le commercial n'a pas pu être enregistré.",
              )}
            </div>
          )}

          <footer className={styles.footer}>
            <button
              type="button"
              className={styles.cancel}
              disabled={pending}
              onClick={onClose}
            >
              Annuler
            </button>
            <button type="submit" className={styles.submit} disabled={pending}>
              {pending && (
                <LoaderCircle
                  className={styles.spinner}
                  size={15}
                  aria-hidden="true"
                />
              )}
              {isEdit ? "Enregistrer" : "Créer le commercial"}
            </button>
          </footer>
        </form>
      </section>
    </>
  );
}
