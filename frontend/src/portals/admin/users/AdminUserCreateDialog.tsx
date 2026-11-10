import { AlertCircle, Eye, EyeOff, LoaderCircle, UserPlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { adminUserError } from "@/entities/admin-user/api/adminUser.api";
import { useCreateAdminClient, useCreateAdminCommercial } from "@/entities/admin-user/api/adminUser.queries";
import type { AdminUser } from "@/entities/admin-user/model/adminUser.types";
import styles from "./AdminUsersPage.module.css";

type Props = { users: AdminUser[]; onClose: () => void; onSaved: (message: string) => void };

export function AdminUserCreateDialog({ users, onClose, onSaved }: Props) {
  const [role, setRole] = useState<"client" | "commercial">("client");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [contactName, setContactName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [accountId, setAccountId] = useState("");
  const createClient = useCreateAdminClient();
  const createCommercial = useCreateAdminCommercial();
  const clients = useMemo(() => users.filter((user) => user.role === "client" && user.isActive), [users]);
  const pending = createClient.isPending || createCommercial.isPending;
  const error = createClient.error ?? createCommercial.error;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      if (role === "client") {
        await createClient.mutateAsync({ email: email.trim(), password, accountName: accountName.trim(), contactName: contactName.trim() });
        onSaved(`Le compte responsable ${accountName.trim()} a été créé.`);
      } else {
        await createCommercial.mutateAsync({ email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim(), accountId });
        onSaved(`Le compte de ${firstName.trim()} ${lastName.trim()} a été créé.`);
      }
      onClose();
    } catch { /* erreur affichée dans le dialogue */ }
  };

  return <>
    <button type="button" className={styles.backdrop} aria-label="Fermer" onClick={() => !pending && onClose()} />
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="create-user-title">
      <header className={styles.dialogHeader}>
        <div><UserPlus size={20} /><div><h2 id="create-user-title">Nouvel utilisateur</h2><p>Créez ses identifiants et son profil.</p></div></div>
        <button type="button" aria-label="Fermer" disabled={pending} onClick={onClose}><X size={18} /></button>
      </header>
      <form onSubmit={submit} className={styles.form}>
        <div className={styles.formBody}>
          <label><span>Type de compte</span><select value={role} onChange={(event) => setRole(event.target.value as "client" | "commercial")}><option value="client">Responsable</option><option value="commercial">Commercial</option></select></label>
          {role === "client" ? <div className={styles.twoColumns}>
            <label><span>Nom du compte</span><input required maxLength={120} value={accountName} onChange={(e) => setAccountName(e.target.value)} /></label>
            <label><span>Nom du contact</span><input required maxLength={120} value={contactName} onChange={(e) => setContactName(e.target.value)} /></label>
          </div> : <>
            <div className={styles.twoColumns}>
              <label><span>Prénom</span><input required maxLength={80} value={firstName} onChange={(e) => setFirstName(e.target.value)} /></label>
              <label><span>Nom</span><input required maxLength={80} value={lastName} onChange={(e) => setLastName(e.target.value)} /></label>
            </div>
            <label><span>Responsable de rattachement</span><select required value={accountId} onChange={(e) => setAccountId(e.target.value)}><option value="">Sélectionner un responsable</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.displayName}</option>)}</select></label>
          </>}
          <label><span>Adresse e-mail</span><input type="email" required maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label><span>Mot de passe initial</span><span className={styles.password}><input type={passwordVisible ? "text" : "password"} required minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" aria-label={passwordVisible ? "Masquer" : "Afficher"} onClick={() => setPasswordVisible((value) => !value)}>{passwordVisible ? <EyeOff size={16} /> : <Eye size={16} />}</button></span><small>8 caractères minimum.</small></label>
          {role === "commercial" && clients.length === 0 && <p className={styles.warning}>Créez ou réactivez d’abord un compte responsable.</p>}
        </div>
        {error && <div className={styles.error} role="alert"><AlertCircle size={16} />{adminUserError(error, "Le compte n'a pas pu être créé.")}</div>}
        <footer className={styles.dialogFooter}><button type="button" disabled={pending} onClick={onClose}>Annuler</button><button type="submit" className={styles.primary} disabled={pending || (role === "commercial" && clients.length === 0)}>{pending && <LoaderCircle className={styles.spinner} size={15} />}Créer le compte</button></footer>
      </form>
    </section>
  </>;
}
