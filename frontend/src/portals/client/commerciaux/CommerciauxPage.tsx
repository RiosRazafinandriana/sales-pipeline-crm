import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Pencil,
  Power,
  PowerOff,
  SearchX,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useProject } from "@/app/providers/useProject";
import { getCommercialApiErrorMessage } from "@/entities/commercial/api/commercial.api";
import {
  useCommercials,
  useSetCommercialStatus,
} from "@/entities/commercial/api/commercial.queries";
import type { Commercial } from "@/entities/commercial/model/commercial.types";
import { commercialFullName } from "@/entities/commercial/model/commercial.types";
import { CommercialDeleteDialog } from "./CommercialDeleteDialog";
import { CommercialFormDialog } from "./CommercialFormDialog";
import { CommercialPasswordDialog } from "./CommercialPasswordDialog";
import { CommerciauxToolbar } from "./CommerciauxToolbar";
import styles from "./CommerciauxPage.module.css";
import {
  applyFilters,
  defaultFilters,
  hasActiveFilters,
  type CommercialFilters,
} from "./commercialFilters";

const TOAST_DURATION = 4200;
const VISIBLE_PROJECTS = 3;

type DialogState =
  | { kind: "create" }
  | { kind: "edit"; commercial: Commercial }
  | { kind: "password"; commercial: Commercial }
  | { kind: "delete"; commercial: Commercial }
  | null;

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date inconnue";

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function initials(commercial: Commercial): string {
  return `${commercial.firstName.charAt(0)}${commercial.lastName.charAt(0)}`.toUpperCase();
}

export default function CommerciauxPage() {
  const { projects } = useProject();
  const query = useCommercials();
  const setStatus = useSetCommercialStatus();

  const [filters, setFilters] = useState<CommercialFilters>(defaultFilters);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [confirmStatusId, setConfirmStatusId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;

    const timeout = window.setTimeout(() => setToast(null), TOAST_DURATION);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const commercials = useMemo(
    () => applyFilters(query.data ?? [], filters),
    [query.data, filters],
  );

  const total = query.data?.length ?? 0;
  const filtered = hasActiveFilters(filters);

  const toggleStatus = async (commercial: Commercial) => {
    try {
      await setStatus.mutateAsync({
        id: commercial.id,
        isActive: !commercial.isActive,
      });
      setConfirmStatusId(null);
      setToast(
        commercial.isActive
          ? `${commercialFullName(commercial)} est désactivé. Sa connexion est désormais refusée.`
          : `${commercialFullName(commercial)} peut de nouveau se connecter.`,
      );
    } catch (error) {
      setConfirmStatusId(null);
      setToast(
        getCommercialApiErrorMessage(
          error,
          "Le statut n'a pas pu être modifié.",
        ),
      );
    }
  };

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span className={styles.eyebrow}>Équipe</span>
          <h1>Commerciaux</h1>
          <p>
            Gérez les accès de vos commerciaux et les projets sur lesquels ils
            travaillent.
          </p>
        </div>
        <div className={styles.headerActions}>
          {!query.isLoading && !query.error && (
            <span className={styles.totalBadge}>
              <Users size={15} aria-hidden="true" />
              {total} commercia{total > 1 ? "ux" : "l"}
            </span>
          )}
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => setDialog({ kind: "create" })}
          >
            <UserPlus size={15} aria-hidden="true" />
            Nouveau commercial
          </button>
        </div>
      </header>

      {query.isLoading && (
        <div className={styles.statePanel} aria-live="polite">
          <span className={styles.loadingMark} aria-hidden="true" />
          <h2>Chargement des commerciaux</h2>
          <p>Nous rassemblons les comptes de votre équipe.</p>
        </div>
      )}

      {query.error && (
        <div className={`${styles.statePanel} ${styles.errorState}`} role="alert">
          <AlertCircle size={25} aria-hidden="true" />
          <h2>Les commerciaux n'ont pas pu être chargés</h2>
          <p>
            {getCommercialApiErrorMessage(
              query.error,
              "Vérifiez la connexion puis réessayez dans quelques instants.",
            )}
          </p>
        </div>
      )}

      {!query.isLoading && !query.error && total === 0 && (
        <div className={styles.statePanel}>
          <UserPlus size={25} aria-hidden="true" />
          <h2>Aucun commercial pour le moment</h2>
          <p>
            Créez un premier compte pour donner accès à vos projets et suivre
            son activité.
          </p>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => setDialog({ kind: "create" })}
          >
            <UserPlus size={15} aria-hidden="true" />
            Nouveau commercial
          </button>
        </div>
      )}

      {!query.isLoading && !query.error && total > 0 && (
        <>
          <CommerciauxToolbar
            filters={filters}
            projects={projects}
            onChange={setFilters}
          />

          {commercials.length === 0 ? (
            <div className={styles.statePanel}>
              <SearchX size={25} aria-hidden="true" />
              <h2>Aucun résultat</h2>
              <p>Aucun commercial ne correspond à ces filtres.</p>
              <button
                type="button"
                className={styles.ghostButton}
                onClick={() => setFilters(defaultFilters)}
              >
                Réinitialiser les filtres
              </button>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Commercial</th>
                    <th>Statut</th>
                    <th>Projets</th>
                    <th>Créé le</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {commercials.map((commercial) => {
                    const fullName = commercialFullName(commercial);
                    const confirming = confirmStatusId === commercial.id;

                    return (
                      <tr key={commercial.id}>
                        <td>
                          <div className={styles.identity}>
                            <span aria-hidden="true">
                              {initials(commercial)}
                            </span>
                            <div>
                              <strong>{fullName}</strong>
                              <small>{commercial.email}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`${styles.status} ${
                              commercial.isActive
                                ? styles.statusActive
                                : styles.statusInactive
                            }`}
                          >
                            {commercial.isActive ? "Actif" : "Inactif"}
                          </span>
                        </td>
                        <td>
                          {commercial.projects.length === 0 ? (
                            <span className={styles.noProject}>Aucun projet</span>
                          ) : (
                            <div className={styles.chips}>
                              {commercial.projects
                                .slice(0, VISIBLE_PROJECTS)
                                .map((project) => (
                                  <span key={project.id}>{project.name}</span>
                                ))}
                              {commercial.projects.length > VISIBLE_PROJECTS && (
                                <span
                                  className={styles.chipMore}
                                  title={commercial.projects
                                    .map((project) => project.name)
                                    .join(", ")}
                                >
                                  +{commercial.projects.length - VISIBLE_PROJECTS}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td>{formatDate(commercial.createdAt)}</td>
                        <td>
                          {confirming ? (
                            <div className={styles.confirmRow}>
                              <span>
                                {commercial.isActive
                                  ? "Désactiver ce compte ?"
                                  : "Réactiver ce compte ?"}
                              </span>
                              <button
                                type="button"
                                className={styles.ghostButton}
                                onClick={() => setConfirmStatusId(null)}
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                className={styles.dangerButton}
                                disabled={setStatus.isPending}
                                onClick={() => toggleStatus(commercial)}
                              >
                                Confirmer
                              </button>
                            </div>
                          ) : (
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                aria-label={`Modifier ${fullName}`}
                                title="Modifier"
                                onClick={() =>
                                  setDialog({ kind: "edit", commercial })
                                }
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Réinitialiser le mot de passe de ${fullName}`}
                                title="Réinitialiser le mot de passe"
                                onClick={() =>
                                  setDialog({ kind: "password", commercial })
                                }
                              >
                                <KeyRound size={15} />
                              </button>
                              <button
                                type="button"
                                aria-label={
                                  commercial.isActive
                                    ? `Désactiver ${fullName}`
                                    : `Réactiver ${fullName}`
                                }
                                title={
                                  commercial.isActive
                                    ? "Désactiver"
                                    : "Réactiver"
                                }
                                onClick={() =>
                                  setConfirmStatusId(commercial.id)
                                }
                              >
                                {commercial.isActive ? (
                                  <PowerOff size={15} />
                                ) : (
                                  <Power size={15} />
                                )}
                              </button>
                              <button
                                type="button"
                                className={styles.destructive}
                                aria-label={`Supprimer ${fullName}`}
                                title="Supprimer définitivement"
                                onClick={() =>
                                  setDialog({ kind: "delete", commercial })
                                }
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {filtered && commercials.length > 0 && (
            <p className={styles.resultCount} aria-live="polite">
              {commercials.length} résultat{commercials.length > 1 ? "s" : ""}{" "}
              sur {total}
            </p>
          )}
        </>
      )}

      {dialog?.kind === "create" && (
        <CommercialFormDialog
          commercial={null}
          onClose={() => setDialog(null)}
          onSaved={setToast}
        />
      )}
      {dialog?.kind === "edit" && (
        <CommercialFormDialog
          commercial={dialog.commercial}
          onClose={() => setDialog(null)}
          onSaved={setToast}
        />
      )}
      {dialog?.kind === "password" && (
        <CommercialPasswordDialog
          commercial={dialog.commercial}
          onClose={() => setDialog(null)}
          onSaved={setToast}
        />
      )}
      {dialog?.kind === "delete" && (
        <CommercialDeleteDialog
          commercial={dialog.commercial}
          onClose={() => setDialog(null)}
          onDeleted={setToast}
        />
      )}

      {toast && (
        <div className={styles.toast} role="status">
          <CheckCircle2 size={17} aria-hidden="true" />
          <span>{toast}</span>
          <button
            type="button"
            aria-label="Fermer la notification"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </section>
  );
}
