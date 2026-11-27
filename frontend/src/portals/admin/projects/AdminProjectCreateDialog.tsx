import {
  AlertCircle,
  FolderPlus,
  LoaderCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import {
  useAdminProjectOptions,
  useCreateAdminProject,
} from "@/entities/admin-project/api/adminProject.queries";
import type {
  AdminProjectCallingMode,
  AdminProjectCustomFieldInput,
  AdminProjectCustomFieldType,
} from "@/entities/admin-project/model/adminProject.types";
import styles from "./AdminProjects.module.css";

type Props = { 
  onClose: () => void; 
  onSaved: (message: string) => void 
};

type CustomFieldForm = AdminProjectCustomFieldInput & {
  id: string;
  keyEdited: boolean;
};

let customFieldSequence = 0;

function slugifyProject(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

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
    id: `custom-field-${customFieldSequence}`,
    key: "",
    label: "",
    type: "text",
    required: true,
    keyEdited: false,
  };
}

export function AdminProjectCreateDialog({ onClose, onSaved }: Props) {
  const options = useAdminProjectOptions();
  const create = useCreateAdminProject();
  const [accountId, setAccountId] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [callingMode, setCallingMode] = useState<AdminProjectCallingMode>("fake_softphone");
  const [customFields, setCustomFields] = useState<CustomFieldForm[]>([]);

  const duplicateKeys = customFields
    .filter(
      (field, index) =>
        field.key &&
        customFields.findIndex((candidate) => candidate.key === field.key) !==
          index,
    )
    .map((field) => field.key);

  const customFieldsError =
    duplicateKeys.length > 0
      ? `Chaque clé doit être unique. Doublon : ${duplicateKeys[0]}.`
      : null;

  const updateCustomField = (id: string, update: Partial<CustomFieldForm>) => {
    setCustomFields((fields) =>
      fields.map((field) =>
        field.id === id ? { ...field, ...update } : field,
      ),
    );
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (customFieldsError) return;

    try {
      await create.mutateAsync({
        accountId,
        name: name.trim(),
        slug: slugifyProject(slug),
        callingMode,
        customFields: customFields.map(({ key, label, type }) => ({
          key: key.trim(),
          label: label.trim(),
          type,
          required: true,
        })),
      });
      onSaved(`Le projet ${name.trim()} a été créé.`);
      onClose();
    } catch {
      /* L’erreur est stockée dans create.error et affichée dans le formulaire. */
    }
  };

  return (
    <>
      <button
        className={styles.backdrop}
        aria-label="Fermer"
        onClick={() => !create.isPending && onClose()}
      />
      <section
        className={`${styles.dialog} ${styles.createDialog}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-project-title"
      >
        <header className={styles.dialogHeader}>
          <div>
            <FolderPlus size={20} />
            <div>
              <h2 id="create-project-title">Nouveau projet</h2>
              <p>Identité, responsable et données métier.</p>
            </div>
          </div>
          <button
            aria-label="Fermer"
            disabled={create.isPending}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <form onSubmit={submit}>
          <div className={styles.formBody}>
            <label>
              <span>Responsable propriétaire</span>
              <select
                required
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                <option value="">Sélectionner un responsable</option>
                {options.data?.accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Nom du projet</span>
              <input
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugEdited) setSlug(slugifyProject(e.target.value));
                }}
              />
            </label>
            <label>
              <span>Slug</span>
              <input
                required
                maxLength={80}
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugifyProject(e.target.value));
                }}
              />
              <small>Identifiant unique, non modifiable après création.</small>
            </label>
            <label>
              <span>Mode d’appel</span>
              <select
                value={callingMode}
                onChange={(e) =>
                  setCallingMode(e.target.value as AdminProjectCallingMode)
                }
              >
                <option value="fake_softphone">Téléphone simulé</option>
                <option value="browser_recording">
                  Appel navigateur enregistré
                </option>
              </select>
            </label>
            <section
              className={styles.customFieldsSection}
              aria-labelledby="custom-fields-title"
            >
              <div className={styles.customFieldsHeader}>
                <div>
                  <h3 id="custom-fields-title">Champs personnalisés</h3>
                  <p>
                    Définissez les données spécifiques attendues pour les leads
                    de ce projet.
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
                  Aucun champ personnalisé. Vous pourrez créer le projet sans
                  configuration métier.
                </p>
              ) : (
                <div className={styles.customFieldsList}>
                  {customFields.map((field, index) => (
                    <div className={styles.customFieldRow} key={field.id}>
                      <label>
                        <span>Libellé</span>
                        <input
                          required
                          maxLength={80}
                          placeholder="Ex. Nombre de voyageurs"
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
                          placeholder="nombre_voyageurs"
                          value={field.key}
                          onChange={(event) =>
                            updateCustomField(field.id, {
                              key: customFieldKey(event.target.value),
                              keyEdited: true,
                            })
                          }
                        />
                        <small>Lettres minuscules, chiffres et _</small>
                      </label>
                      <label>
                        <span>Type</span>
                        <select
                          value={field.type}
                          onChange={(event) =>
                            updateCustomField(field.id, {
                              type: event.target
                                .value as AdminProjectCustomFieldType,
                            })
                          }
                        >
                          <option value="text">Texte</option>
                          <option value="number">Nombre</option>
                          <option value="boolean">Oui / Non</option>
                          <option value="date">Date</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        className={styles.removeFieldButton}
                        aria-label={`Supprimer le champ ${index + 1}`}
                        title="Supprimer ce champ"
                        onClick={() =>
                          setCustomFields((fields) =>
                            fields.filter(
                              (candidate) => candidate.id !== field.id,
                            ),
                          )
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              )}{/*
              <small>
                Tous les champs sont obligatoires pour le moment. Les champs
                facultatifs seront disponibles avec leur prise en charge par
                l’ingestion.
              </small>*/}
              {customFieldsError && (
                <div className={styles.fieldError}>
                  <AlertCircle size={15} />
                  {customFieldsError}
                </div>
              )}
            </section>
          </div>
          {create.error && (
            <div className={styles.error}>
              <AlertCircle size={16} />
              {adminProjectError(
                create.error,
                "Le projet n'a pas pu être créé.",
              )}
            </div>
          )}
          <footer className={styles.dialogFooter}>
            <button type="button" onClick={onClose}>
              Annuler
            </button>
            <button
              className={styles.primary}
              disabled={
                create.isPending ||
                options.isLoading ||
                !options.data?.accounts.length ||
                Boolean(customFieldsError)
              }
            >
              {create.isPending && (
                <LoaderCircle className={styles.spinner} size={15} />
              )}
              Créer le projet
            </button>
          </footer>
        </form>
      </section>
    </>
  );
}
