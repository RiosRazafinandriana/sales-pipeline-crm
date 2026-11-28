import {
  AlertCircle,
  LoaderCircle,
  Search,
  UserRoundCog,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import {
  useAdminProjectCommercials,
  useSetAdminProjectCommercials,
} from "@/entities/admin-project/api/adminProject.queries";
import type { AdminProjectDetail } from "@/entities/admin-project/model/adminProject.types";
import styles from "./AdminProjects.module.css";

type Props = {
  project: AdminProjectDetail;
  onClose: () => void;
  onSaved: (message: string) => void;
};

function normalized(value: string) {
  return value.trim().toLocaleLowerCase("fr");
}

export function AdminProjectCommercialsDialog({
  project,
  onClose,
  onSaved,
}: Props) {
  const query = useAdminProjectCommercials(project.id);
  const mutation = useSetAdminProjectCommercials();
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<string[] | null>(null);

  const initialIds = useMemo(
    () =>
      query.data?.commercials
        .filter((commercial) => commercial.assigned)
        .map((commercial) => commercial.id) ?? [],
    [query.data],
  );
  const selectedIds = selection ?? initialIds;
  const selectedSet = new Set(selectedIds);
  const filteredCommercials = useMemo(() => {
    const term = normalized(search);
    if (!term) return query.data?.commercials ?? [];
    return (query.data?.commercials ?? []).filter((commercial) =>
      `${commercial.name} ${commercial.email}`
        .toLocaleLowerCase("fr")
        .includes(term),
    );
  }, [query.data, search]);
  const dirty =
    [...selectedIds].sort().join(",") !== [...initialIds].sort().join(",");

  const toggle = (id: string) => {
    setSelection((current) => {
      const source = current ?? initialIds;
      return source.includes(id)
        ? source.filter((commercialId) => commercialId !== id)
        : [...source, id];
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!dirty) {
      onClose();
      return;
    }
    try {
      await mutation.mutateAsync({
        id: project.id,
        commercialIds: selectedIds,
      });
      onSaved(
        `Les affectations commerciales de ${project.name} ont été mises à jour.`,
      );
      onClose();
    } catch {
      /* L'erreur de mutation est affichée dans le dialogue. */
    }
  };

  const error = query.error ?? mutation.error;

  return (
    <>
      <button
        className={styles.backdrop}
        aria-label="Fermer"
        onClick={() => !mutation.isPending && onClose()}
      />
      <section
        className={`${styles.dialog} ${styles.commercialAssignmentsDialog}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-commercials-title"
      >
        <header className={styles.dialogHeader}>
          <div>
            <UserRoundCog size={20} />
            <div>
              <h2 id="project-commercials-title">Gérer les commerciaux</h2>
              <p>{project.name}</p>
            </div>
          </div>
          <button
            aria-label="Fermer"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </header>
        <form onSubmit={save}>
          <div className={styles.commercialAssignmentsBody}>
            <label className={styles.assignmentSearch}>
              <Search size={16} />
              <input
                type="search"
                placeholder="Rechercher un commercial…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>

            <div className={styles.assignmentSummary}>
              <strong>{selectedIds.length}</strong>
              <span>
                commercial{selectedIds.length === 1 ? "" : "aux"} sélectionné
                {selectedIds.length === 1 ? "" : "s"}
              </span>
            </div>

            {query.isLoading ? (
              <div className={styles.assignmentState}>
                <LoaderCircle className={styles.spinner} size={22} />
                Chargement des commerciaux…
              </div>
            ) : filteredCommercials.length === 0 ? (
              <div className={styles.assignmentState}>
                Aucun commercial ne correspond à cette recherche.
              </div>
            ) : (
              <div className={styles.commercialAssignmentList}>
                {filteredCommercials.map((commercial) => (
                  <label key={commercial.id}>
                    <input
                      type="checkbox"
                      checked={selectedSet.has(commercial.id)}
                      disabled={mutation.isPending}
                      onChange={() => toggle(commercial.id)}
                    />
                    <span>
                      <strong>{commercial.name}</strong>
                      <small>{commercial.email}</small>
                    </span>
                    <em
                      className={
                        commercial.isActive
                          ? styles.assignmentActive
                          : styles.assignmentInactive
                      }
                    >
                      {commercial.isActive ? "Actif" : "Inactif"}
                    </em>
                  </label>
                ))}
              </div>
            )}
          </div>
          {error && (
            <div className={styles.error}>
              <AlertCircle size={16} />
              {adminProjectError(
                error,
                "Les affectations n'ont pas pu être enregistrées.",
              )}
            </div>
          )}
          <footer className={styles.dialogFooter}>
            <button type="button" onClick={onClose}>
              Annuler
            </button>
            <button
              className={styles.primary}
              disabled={query.isLoading || mutation.isPending || !dirty}
            >
              {mutation.isPending && (
                <LoaderCircle className={styles.spinner} size={15} />
              )}
              Enregistrer les affectations
            </button>
          </footer>
        </form>
      </section>
    </>
  );
}
