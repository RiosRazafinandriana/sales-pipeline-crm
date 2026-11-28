import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useUpdateAdminProject } from "@/entities/admin-project/api/adminProject.queries";
import type {
  AdminProjectCallingMode,
  AdminProjectCustomFieldType,
  AdminProjectCustomFieldUpdateInput,
  AdminProjectDetail,
} from "@/entities/admin-project/model/adminProject.types";
import actionStyles from "./AdminProjectActions.module.css";
import styles from "./AdminProjects.module.css";

type Props = {
  project: AdminProjectDetail;
  onClose: () => void;
  onSaved: (message: string) => void;
};

type CustomFieldForm = AdminProjectCustomFieldUpdateInput & {
  id: string;
  hasValues: boolean;
  keyEdited: boolean;
};

let customFieldSequence = 0;

function customFieldKey(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const prefixed = /^[a-z]/.test(normalized)
    ? normalized
    : normalized
      ? `champ_${normalized}`
      : "";
  return prefixed.slice(0, 50).replace(/_+$/g, "");
}

function newCustomField(): CustomFieldForm {
  customFieldSequence += 1;
  return {
    id: `edit-custom-field-${customFieldSequence}`,
    key: "",
    label: "",
    type: "text",
    required: true,
    hasValues: false,
    keyEdited: false,
  };
}

export function AdminProjectEditDialog({ project, onClose, onSaved }: Props) {
  const [name, setName] = useState(project.name);
  const [callingMode, setCallingMode] = useState<AdminProjectCallingMode>(
    project.callingMode,
  );
  const [customFields, setCustomFields] = useState<CustomFieldForm[]>(() =>
    project.customFields.map((field) => ({
      id: `existing-custom-field-${field.key}`,
      key: field.key,
      label: field.label,
      type: field.type,
      required: true,
      hasValues: field.hasValues,
      keyEdited: true,
    })),
  );
  const update = useUpdateAdminProject();

  const duplicateKey = customFields.find(
    (field, index) =>
      field.key &&
      customFields.findIndex((candidate) => candidate.key === field.key) !==
        index,
  )?.key;

  const updateCustomField = (
    id: string,
    fieldUpdate: Partial<CustomFieldForm>,
  ) => {
    setCustomFields((fields) =>
      fields.map((field) =>
        field.id === id ? { ...field, ...fieldUpdate } : field,
      ),
    );
  };

  const moveCustomField = (index: number, direction: -1 | 1) => {
    setCustomFields((fields) => {
      const target = index + direction;
      if (target < 0 || target >= fields.length) return fields;
      const next = [...fields];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (duplicateKey) return;

    const normalizedCustomFields = customFields.map(
      ({ key, label, type }): AdminProjectCustomFieldUpdateInput => ({
        key: key.trim(),
        label: label.trim(),
        type,
        required: true,
      }),
    );
    const previousCustomFields = project.customFields.map(
      ({ key, label, type }): AdminProjectCustomFieldUpdateInput => ({
        key,
        label,
        type,
        required: true,
      }),
    );
    const customFieldsChanged =
      JSON.stringify(normalizedCustomFields) !==
      JSON.stringify(previousCustomFields);
    const existingKeys = new Set(
      project.customFields.map((field) => field.key),
    );
    const addedFields = customFields.filter(
      (field) => !existingKeys.has(field.key),
    );

    if (
      customFieldsChanged &&
      addedFields.length > 0 &&
      !window.confirm(
        "Les nouveaux champs seront obligatoires pour les prochains leads. Vérifiez que les formulaires et intégrations sources sont à jour. Continuer ?",
      )
    ) {
      return;
    }

    const input = {
      ...(name.trim() !== project.name && { name: name.trim() }),
      ...(callingMode !== project.callingMode && { callingMode }),
      ...(customFieldsChanged && { customFields: normalizedCustomFields }),
    };
    if (!Object.keys(input).length) {
      onClose();
      return;
    }

    try {
      await update.mutateAsync({ id: project.id, input });
      onSaved(`Le projet ${name.trim()} a été mis à jour.`);
      onClose();
    } catch {
      /* L’erreur est stockée dans update.error et affichée dans le formulaire. */
    }
  };

  return (
    <>
      <button
        className={styles.backdrop}
        aria-label="Fermer"
        onClick={() => !update.isPending && onClose()}
      />
      <section
        className={`${styles.dialog} ${styles.createDialog}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-project-title"
      >
        <header className={styles.dialogHeader}>
          <div>
            <Pencil size={20} />
            <div>
              <h2 id="edit-project-title">Modifier le projet</h2>
              <p>Identité et données métier du projet.</p>
            </div>
          </div>
          <button
            aria-label="Fermer"
            disabled={update.isPending}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <form onSubmit={submit}>
          <div className={styles.formBody}>
            <label>
              <span>Nom du projet</span>
              <input
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              <span>Mode d’appel</span>
              <select
                value={callingMode}
                disabled={project.status === "archived"}
                onChange={(event) =>
                  setCallingMode(event.target.value as AdminProjectCallingMode)
                }
              >
                <option value="fake_softphone">Téléphone simulé</option>
                <option value="browser_recording">
                  Appel navigateur enregistré
                </option>
              </select>
              {project.status === "archived" && (
                <small>Réactivez le projet pour modifier ce réglage.</small>
              )}
            </label>
            <div className={actionStyles.readonlyGrid}>
              <div>
                <span>Responsable propriétaire</span>
                <strong>{project.account.name}</strong>
              </div>
              <div>
                <span>Slug immuable</span>
                <strong>{project.slug}</strong>
              </div>
            </div>

            <section
              className={styles.customFieldsSection}
              aria-labelledby="edit-custom-fields-title"
            >
              <div className={styles.customFieldsHeader}>
                <div>
                  <h3 id="edit-custom-fields-title">Champs personnalisés</h3>
                  <p>
                    Les propriétés structurelles sont verrouillées dès qu’un
                    lead possède une valeur.
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.addFieldButton}
                  disabled={customFields.length >= 20}
                  onClick={() =>
                    setCustomFields((fields) => [...fields, newCustomField()])
                  }
                >
                  <Plus size={15} />
                  Ajouter un champ
                </button>
              </div>

              {customFields.length === 0 ? (
                <p className={styles.emptyCustomFields}>
                  Aucun champ personnalisé configuré.
                </p>
              ) : (
                <div className={styles.customFieldsList}>
                  {customFields.map((field, index) => {
                    const inherited = field.type === null;
                    const structureLocked = field.hasValues || inherited;
                    const lockMessage = inherited
                      ? "Configuration héritée : une migration est nécessaire."
                      : "Clé, type et suppression verrouillés car ce champ contient des données.";

                    return (
                      <div
                        className={`${styles.customFieldRow} ${styles.editCustomFieldRow}`}
                        key={field.id}
                      >
                        <label>
                          <span>Libellé</span>
                          <input
                            required
                            maxLength={80}
                            disabled={inherited}
                            value={field.label}
                            onChange={(event) => {
                              const label = event.target.value;
                              updateCustomField(field.id, {
                                label,
                                ...(!field.keyEdited && {
                                  key: customFieldKey(label),
                                }),
                              });
                            }}
                          />
                        </label>
                        <label>
                          <span>Clé technique</span>
                          <input
                            required
                            maxLength={50}
                            pattern="[a-z][a-z0-9_]{0,49}"
                            disabled={structureLocked}
                            value={field.key}
                            onChange={(event) =>
                              updateCustomField(field.id, {
                                key: customFieldKey(event.target.value),
                                keyEdited: true,
                              })
                            }
                          />
                        </label>
                        <label>
                          <span>Type</span>
                          <select
                            value={field.type ?? ""}
                            disabled={structureLocked}
                            onChange={(event) =>
                              updateCustomField(field.id, {
                                type: event.target
                                  .value as AdminProjectCustomFieldType,
                              })
                            }
                          >
                            {inherited && (
                              <option value="">Non typé (hérité)</option>
                            )}
                            <option value="text">Texte</option>
                            <option value="number">Nombre</option>
                            <option value="boolean">Oui / Non</option>
                            <option value="date">Date</option>
                          </select>
                        </label>
                        <div className={styles.customFieldActions}>
                          <button
                            type="button"
                            aria-label={`Monter le champ ${field.label || index + 1}`}
                            title="Monter"
                            disabled={index === 0 || inherited}
                            onClick={() => moveCustomField(index, -1)}
                          >
                            <ArrowUp size={15} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Descendre le champ ${field.label || index + 1}`}
                            title="Descendre"
                            disabled={
                              index === customFields.length - 1 || inherited
                            }
                            onClick={() => moveCustomField(index, 1)}
                          >
                            <ArrowDown size={15} />
                          </button>
                          <button
                            type="button"
                            className={styles.removeFieldButton}
                            aria-label={`Supprimer le champ ${field.label || index + 1}`}
                            title={
                              structureLocked
                                ? lockMessage
                                : "Supprimer ce champ"
                            }
                            disabled={structureLocked}
                            onClick={() =>
                              setCustomFields((fields) =>
                                fields.filter(
                                  (candidate) => candidate.id !== field.id,
                                ),
                              )
                            }
                          >
                            {structureLocked ? (
                              <LockKeyhole size={15} />
                            ) : (
                              <Trash2 size={15} />
                            )}
                          </button>
                        </div>
                        {structureLocked && (
                          <small className={styles.customFieldLockMessage}>
                            <LockKeyhole size={12} />
                            {lockMessage}
                          </small>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {duplicateKey && (
                <div className={styles.fieldError}>
                  <AlertCircle size={15} />
                  Chaque clé doit être unique. Doublon : {duplicateKey}.
                </div>
              )}
            </section>
          </div>
          {update.error && (
            <div className={styles.error}>
              <AlertCircle size={16} />
              {adminProjectError(
                update.error,
                "Le projet n'a pas pu être modifié.",
              )}
            </div>
          )}
          <footer className={styles.dialogFooter}>
            <button type="button" onClick={onClose}>
              Annuler
            </button>
            <button
              className={styles.primary}
              disabled={update.isPending || Boolean(duplicateKey)}
            >
              {update.isPending && (
                <LoaderCircle className={styles.spinner} size={15} />
              )}
              Enregistrer
            </button>
          </footer>
        </form>
      </section>
    </>
  );
}
