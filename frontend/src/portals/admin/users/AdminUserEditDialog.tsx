import { AlertCircle, Eye, EyeOff, LoaderCircle, Pencil, X } from "lucide-react";
import { useMemo, useState } from "react";
import { adminUserError } from "@/entities/admin-user/api/adminUser.api";
import { useAdminUser, useResetAdminUserPassword, useSetAdminUserProjects, useUpdateAdminUser } from "@/entities/admin-user/api/adminUser.queries";
import type { AdminUser } from "@/entities/admin-user/model/adminUser.types";
import styles from "./AdminUsersPage.module.css";

type Props = { user: AdminUser; users: AdminUser[]; onClose: () => void; onSaved: (message: string) => void };

export function AdminUserEditDialog({ user, users, onClose, onSaved }: Props) {
  const detail = useAdminUser(user.id);
  const update = useUpdateAdminUser();
  const setProjects = useSetAdminUserProjects();
  const resetPassword = useResetAdminUserPassword();
  const clients = useMemo(() => users.filter((item) => item.role === "client" && item.isActive), [users]);
  const [email, setEmail] = useState(user.email);
  const [accountName, setAccountName] = useState(user.role === "client" ? user.displayName : "");
  const [contactName, setContactName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [accountId, setAccountId] = useState(user.account?.id ?? "");
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [localError, setLocalError] = useState<unknown>(null);
  const [hydrated, setHydrated] = useState(false);

  if (detail.data && !hydrated) {
    setEmail(detail.data.email);
    setAccountName(detail.data.displayName);
    setContactName(detail.data.contactName ?? "");
    setFirstName(detail.data.firstName ?? "");
    setLastName(detail.data.lastName ?? "");
    setAccountId(detail.data.account?.id ?? "");
    setProjectIds(detail.data.projectIds);
    setHydrated(true);
  }

  const pending = update.isPending || setProjects.isPending || resetPassword.isPending;
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setLocalError(null);
    if (!detail.data) return;
    try {
      const accountChanged = user.role === "commercial" && accountId !== detail.data.account?.id;
      if (accountChanged && detail.data.projectIds.length > 0 && !window.confirm("Changer de responsable retirera toutes les affectations actuelles. Continuer ?")) return;
      await update.mutateAsync({ id: user.id, input: user.role === "client" ? { email: email.trim(), accountName: accountName.trim(), contactName: contactName.trim() } : { email: email.trim(), firstName: firstName.trim(), lastName: lastName.trim(), accountId } });
      if (user.role === "commercial") await setProjects.mutateAsync({ id: user.id, projectIds: accountChanged ? [] : projectIds });
      onSaved(`${user.displayName} a été mis à jour.`); onClose();
    } catch (error) { setLocalError(error); }
  };
  const changePassword = async () => {
    if (password.length < 8 || !window.confirm(`Définir ce nouveau mot de passe pour ${user.displayName} ?`)) return;
    setLocalError(null);
    try { await resetPassword.mutateAsync({ id: user.id, password }); setPassword(""); onSaved(`Le mot de passe de ${user.displayName} a été remplacé et ses sessions ont été invalidées.`); }
    catch (error) { setLocalError(error); }
  };
  const toggleProject = (id: string) => setProjectIds((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);
  const error = localError ?? detail.error;

  return <><button className={styles.backdrop} aria-label="Fermer" onClick={() => !pending && onClose()} /><section className={`${styles.dialog} ${styles.editDialog}`} role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
    <header className={styles.dialogHeader}><div><Pencil size={20} /><div><h2 id="edit-user-title">Modifier {user.displayName}</h2><p>Profil, accès aux projets et sécurité.</p></div></div><button aria-label="Fermer" disabled={pending} onClick={onClose}><X size={18} /></button></header>
    {detail.isLoading ? <div className={styles.dialogState}><span className={styles.spinner} />Chargement du compte…</div> : <form onSubmit={save} className={styles.form}><div className={styles.formBody}>
      <h3>Profil</h3>
      {user.role === "client" ? <div className={styles.twoColumns}><label><span>Nom du compte</span><input required value={accountName} onChange={(e) => setAccountName(e.target.value)} /></label><label><span>Nom du contact</span><input required value={contactName} onChange={(e) => setContactName(e.target.value)} /></label></div> : <><div className={styles.twoColumns}><label><span>Prénom</span><input required value={firstName} onChange={(e) => setFirstName(e.target.value)} /></label><label><span>Nom</span><input required value={lastName} onChange={(e) => setLastName(e.target.value)} /></label></div><label><span>Responsable de rattachement</span><select required value={accountId} onChange={(e) => { setAccountId(e.target.value); if (e.target.value !== detail.data?.account?.id) setProjectIds([]); }}><option value="">Sélectionner</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.displayName}</option>)}</select></label></>}
      <label><span>Adresse e-mail</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {user.role === "commercial" && <section className={styles.formSection}><h3>Accès aux projets</h3>{accountId !== detail.data?.account?.id ? <p className={styles.warning}>Enregistrez d’abord le nouveau responsable, puis rouvrez cette fiche pour affecter ses projets.</p> : detail.data?.availableProjects.length ? <div className={styles.projectList}>{detail.data.availableProjects.map((project) => <label key={project.id}><input type="checkbox" checked={projectIds.includes(project.id)} onChange={() => toggleProject(project.id)} /><span>{project.name}</span>{project.status !== "active" && <small>Archivé</small>}</label>)}</div> : <p className={styles.muted}>Aucun projet disponible pour ce responsable.</p>}</section>}
      <section className={styles.formSection}><h3>Sécurité</h3><label><span>Nouveau mot de passe</span><span className={styles.password}><input type={passwordVisible ? "text" : "password"} minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" onClick={() => setPasswordVisible((value) => !value)}>{passwordVisible ? <EyeOff size={16} /> : <Eye size={16} />}</button></span><small>La modification déconnectera les sessions existantes.</small></label><button type="button" className={styles.secondaryAction} disabled={pending || password.length < 8} onClick={() => void changePassword()}>Remplacer le mot de passe</button></section>
    </div>{error && <div className={styles.error}><AlertCircle size={16} />{adminUserError(error, "L'opération n'a pas pu être effectuée.")}</div>}<footer className={styles.dialogFooter}><button type="button" onClick={onClose}>Annuler</button><button className={styles.primary} disabled={pending}>{pending && <LoaderCircle className={styles.spinner} size={15} />}Enregistrer</button></footer></form>}
  </section></>;
}
