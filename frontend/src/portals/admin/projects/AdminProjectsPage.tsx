import { AlertCircle, FolderKanban, FolderPlus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useAdminProjects } from "@/entities/admin-project/api/adminProject.queries";
import type {
  AdminProjectCallingMode,
  AdminProjectStatus,
} from "@/entities/admin-project/model/adminProject.types";
import { AdminProjectCreateDialog } from "./AdminProjectCreateDialog";
import styles from "./AdminProjects.module.css";

export default function AdminProjectsPage() {
  const query = useAdminProjects();
  const [search, setSearch] = useState("");
  const [accountId, setAccountId] = useState("all");
  const [status, setStatus] = useState<"all" | AdminProjectStatus>("all");
  const [mode, setMode] = useState<"all" | AdminProjectCallingMode>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const accounts = useMemo(
    () =>
      Array.from(
        new Map(
          (query.data ?? []).map((item) => [item.account.id, item.account]),
        ).values(),
      ).sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [query.data],
  );
  const projects = useMemo(
    () =>
      (query.data ?? []).filter((project) => {
        const text =
          `${project.name} ${project.slug} ${project.account.name}`.toLocaleLowerCase(
            "fr",
          );
        return (
          (!search || text.includes(search.toLocaleLowerCase("fr"))) &&
          (accountId === "all" || project.account.id === accountId) &&
          (status === "all" || project.status === status) &&
          (mode === "all" || project.callingMode === mode)
        );
      }),
    [accountId, mode, query.data, search, status],
  );

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span>Administration</span>
          <h1>Projets</h1>
          <p>
            Consultez les projets de la plateforme et créez de nouveaux espaces
            de travail.
          </p>
        </div>
        <button className={styles.primary} onClick={() => setCreateOpen(true)}>
          <FolderPlus size={16} />
          Nouveau projet
        </button>
      </header>
      {message && (
        <div className={styles.notice}>
          {message}
          <button aria-label="Fermer" onClick={() => setMessage(null)}>
            <X size={15} />
          </button>
        </div>
      )}
      {query.isLoading && (
        <div className={styles.state}>
          <span className={styles.spinner} />
          <h2>Chargement des projets</h2>
        </div>
      )}
      {query.error && (
        <div className={styles.state}>
          <AlertCircle size={26} />
          <h2>Impossible de charger les projets</h2>
          <p>
            {adminProjectError(
              query.error,
              "Réessayez dans quelques instants.",
            )}
          </p>
        </div>
      )}
      {!query.isLoading && !query.error && (
        <>
          <div className={styles.toolbar}>
            <label className={styles.search}>
              <Search size={16} />
              <input
                type="search"
                placeholder="Rechercher un projet…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label>
              <span>Responsable</span>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                <option value="all">Tous</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Statut</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
              >
                <option value="all">Tous</option>
                <option value="active">Actifs</option>
                <option value="archived">Archivés</option>
              </select>
            </label>
            <label>
              <span>Appels</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as typeof mode)}
              >
                <option value="all">Tous</option>
                <option value="fake_softphone">Simulés</option>
                <option value="browser_recording">Navigateur</option>
              </select>
            </label>
            <strong className={styles.count}>{projects.length}</strong>
          </div>
          {projects.length === 0 ? (
            <div className={styles.state}>
              <FolderKanban size={26} />
              <h2>Aucun projet</h2>
              <p>Aucun projet ne correspond aux critères actuels.</p>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Projet</th>
                    <th>Responsable</th>
                    <th>Statut</th>
                    <th>Mode d’appel</th>
                    <th>Commerciaux</th>
                    <th>Création</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {projects.map((project) => (
                    <tr key={project.id}>
                      <td>
                        <strong>{project.name}</strong>
                        <small>{project.slug}</small>
                      </td>
                      <td>{project.account.name}</td>
                      <td>
                        <span
                          className={
                            project.status === "active"
                              ? styles.active
                              : styles.archived
                          }
                        >
                          {project.status === "active" ? "Actif" : "Archivé"}
                        </span>
                      </td>
                      <td>
                        {project.callingMode === "browser_recording"
                          ? "Navigateur enregistré"
                          : "Téléphone simulé"}
                      </td>
                      <td>{project.commercialCount}</td>
                      <td>
                        {new Intl.DateTimeFormat("fr-FR", {
                          dateStyle: "medium",
                        }).format(new Date(project.createdAt))}
                      </td>
                      <td>
                        <Link
                          className={styles.detailLink}
                          to={`/admin/projects/${project.id}`}
                        >
                          Consulter
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {createOpen && (
        <AdminProjectCreateDialog
          onClose={() => setCreateOpen(false)}
          onSaved={setMessage}
        />
      )}
    </section>
  );
}
