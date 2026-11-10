import { AlertCircle, Pencil, Search, UserPlus, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { adminUserError } from "@/entities/admin-user/api/adminUser.api";
import { useAdminUsers, useSetAdminUserStatus } from "@/entities/admin-user/api/adminUser.queries";
import type { AdminUser, AdminUserRole } from "@/entities/admin-user/model/adminUser.types";
import { AdminUserCreateDialog } from "./AdminUserCreateDialog";
import { AdminUserEditDialog } from "./AdminUserEditDialog";
import styles from "./AdminUsersPage.module.css";

type RoleFilter = "all" | AdminUserRole;
type StatusFilter = "all" | "active" | "inactive";

export default function AdminUsersPage() {
  const query = useAdminUsers();
  const statusMutation = useSetAdminUserStatus();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const users = useMemo(() => (query.data ?? []).filter((user) => {
    const text = `${user.displayName} ${user.email} ${user.account?.name ?? ""}`.toLocaleLowerCase("fr");
    return (!search || text.includes(search.toLocaleLowerCase("fr"))) && (role === "all" || user.role === role) && (status === "all" || user.isActive === (status === "active"));
  }), [query.data, role, search, status]);

  const toggle = async (id: string, current: boolean, name: string) => {
    if (!window.confirm(`${current ? "Désactiver" : "Réactiver"} le compte de ${name} ?`)) return;
    try {
      await statusMutation.mutateAsync({ id, isActive: !current });
      setMessage(current ? `${name} ne peut plus se connecter.` : `${name} peut de nouveau se connecter.`);
    } catch (error) {
      setMessage(adminUserError(error, "Le statut n'a pas pu être modifié."));
    }
  };

  return (
    <section className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <span>Administration</span>
          <h1>Utilisateurs</h1>
          <p>
            Créez les comptes responsables et commerciaux, puis contrôlez leur accès.
          </p>
        </div>
        <button className={styles.primary} onClick={() => setCreateOpen(true)}>
          <UserPlus size={16} />
          Nouvel utilisateur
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
          <h2>Chargement des utilisateurs</h2>
        </div>
      )}
      {query.error && (
        <div className={styles.state}>
          <AlertCircle size={26} />
          <h2>Impossible de charger les utilisateurs</h2>
          <p>
            {adminUserError(query.error, "Réessayez dans quelques instants.")}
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
                placeholder="Rechercher un utilisateur…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label>
              <span>Rôle</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RoleFilter)}
              >
                <option value="all">Tous</option>
                <option value="client">Responsables</option>
                <option value="commercial">Commerciaux</option>
              </select>
            </label>
            <label>
              <span>Statut</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StatusFilter)}
              >
                <option value="all">Tous</option>
                <option value="active">Actifs</option>
                <option value="inactive">Inactifs</option>
              </select>
            </label>
            <span className={styles.count}>
              <Users size={15} />
              {users.length}
            </span>
          </div>
          {users.length === 0 ? (
            <div className={styles.state}>
              <Users size={26} />
              <h2>Aucun utilisateur</h2>
              <p>Aucun compte ne correspond aux critères actuels.</p>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Utilisateur</th>
                    <th>Rôle</th>
                    <th>Responsable</th>
                    <th>Statut</th>
                    <th>Création</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <strong>{user.displayName}</strong>
                        <small>{user.email}</small>
                      </td>
                      <td>
                        <span className={styles.role}>
                          {user.role === "client" ? "Responsable" : "Commercial"}
                        </span>
                      </td>
                      <td>
                        {user.role === "client"
                          ? "—"
                          : (user.account?.name ?? <em>Non rattaché</em>)}
                      </td>
                      <td>
                        <span
                          className={
                            user.isActive ? styles.active : styles.inactive
                          }
                        >
                          {user.isActive ? "Actif" : "Inactif"}
                        </span>
                      </td>
                      <td>
                        {new Intl.DateTimeFormat("fr-FR", {
                          dateStyle: "medium",
                        }).format(new Date(user.createdAt))}
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            className={styles.editButton}
                            onClick={() => setEditing(user)}
                          >
                            <Pencil size={14} />
                            Modifier
                          </button>
                          <button
                            className={styles.statusButton}
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              void toggle(
                                user.id,
                                user.isActive,
                                user.displayName,
                              )
                            }
                          >
                            {user.isActive ? "Désactiver" : "Réactiver"}
                          </button>
                        </div>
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
        <AdminUserCreateDialog
          users={query.data ?? []}
          onClose={() => setCreateOpen(false)}
          onSaved={setMessage}
        />
      )}
      {editing && (
        <AdminUserEditDialog
          user={editing}
          users={query.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={setMessage}
        />
      )}
    </section>
  );
}
