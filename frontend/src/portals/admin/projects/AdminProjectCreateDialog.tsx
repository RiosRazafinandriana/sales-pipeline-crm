import { AlertCircle, FolderPlus, LoaderCircle, X } from "lucide-react";
import { useState } from "react";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useAdminProjectOptions, useCreateAdminProject } from "@/entities/admin-project/api/adminProject.queries";
import type { AdminProjectCallingMode } from "@/entities/admin-project/model/adminProject.types";
import styles from "./AdminProjects.module.css";

type Props = { onClose: () => void; onSaved: (message: string) => void };
function slugifyProject(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");
}

export function AdminProjectCreateDialog({ onClose, onSaved }: Props) {
  const options = useAdminProjectOptions();
  const create = useCreateAdminProject();
  const [accountId, setAccountId] = useState("");
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [callingMode, setCallingMode] = useState<AdminProjectCallingMode>("fake_softphone");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await create.mutateAsync({ accountId, name: name.trim(), slug: slugifyProject(slug), callingMode });
      onSaved(`Le projet ${name.trim()} a été créé.`); onClose();
    } catch { /* mutation affichée ci-dessous */ }
  };
  return <><button className={styles.backdrop} aria-label="Fermer" onClick={() => !create.isPending && onClose()} /><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="create-project-title"><header className={styles.dialogHeader}><div><FolderPlus size={20} /><div><h2 id="create-project-title">Nouveau projet</h2><p>Identité et responsable propriétaire.</p></div></div><button aria-label="Fermer" disabled={create.isPending} onClick={onClose}><X size={18} /></button></header><form onSubmit={submit}><div className={styles.formBody}>
    <label><span>Responsable propriétaire</span><select required value={accountId} onChange={(e) => setAccountId(e.target.value)}><option value="">Sélectionner un responsable</option>{options.data?.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
    <label><span>Nom du projet</span><input autoFocus required maxLength={120} value={name} onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(slugifyProject(e.target.value)); }} /></label>
    <label><span>Slug</span><input required maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={slug} onChange={(e) => { setSlugEdited(true); setSlug(slugifyProject(e.target.value)); }} /><small>Identifiant unique, non modifiable après création.</small></label>
    <label><span>Mode d’appel</span><select value={callingMode} onChange={(e) => setCallingMode(e.target.value as AdminProjectCallingMode)}><option value="fake_softphone">Téléphone simulé</option><option value="browser_recording">Appel navigateur enregistré</option></select></label>
  </div>{create.error && <div className={styles.error}><AlertCircle size={16} />{adminProjectError(create.error, "Le projet n'a pas pu être créé.")}</div>}<footer className={styles.dialogFooter}><button type="button" onClick={onClose}>Annuler</button><button className={styles.primary} disabled={create.isPending || options.isLoading || !options.data?.accounts.length}>{create.isPending && <LoaderCircle className={styles.spinner} size={15} />}Créer le projet</button></footer></form></section></>;
}
