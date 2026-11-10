import { AlertCircle, LoaderCircle, Pencil, X } from "lucide-react";
import { useState } from "react";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useUpdateAdminProject } from "@/entities/admin-project/api/adminProject.queries";
import type { AdminProjectDetail, AdminProjectCallingMode } from "@/entities/admin-project/model/adminProject.types";
import styles from "./AdminProjects.module.css";
import actionStyles from "./AdminProjectActions.module.css";

type Props = { project: AdminProjectDetail; onClose: () => void; onSaved: (message: string) => void };

export function AdminProjectEditDialog({ project, onClose, onSaved }: Props) {
  const [name, setName] = useState(project.name);
  const [callingMode, setCallingMode] = useState<AdminProjectCallingMode>(project.callingMode);
  const update = useUpdateAdminProject();
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const input = {
      ...(name.trim() !== project.name && { name: name.trim() }),
      ...(callingMode !== project.callingMode && { callingMode }),
    };
    if (!Object.keys(input).length) { onClose(); return; }
    try {
      await update.mutateAsync({ id: project.id, input });
      onSaved(`Le projet ${name.trim()} a été mis à jour.`); onClose();
    } catch { /* erreur affichée dans le dialogue */ }
  };
  return <><button className={styles.backdrop} aria-label="Fermer" onClick={() => !update.isPending && onClose()} /><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="edit-project-title"><header className={styles.dialogHeader}><div><Pencil size={20} /><div><h2 id="edit-project-title">Modifier le projet</h2><p>Informations sans impact sur les données métier.</p></div></div><button aria-label="Fermer" disabled={update.isPending} onClick={onClose}><X size={18} /></button></header><form onSubmit={submit}><div className={styles.formBody}>
    <label><span>Nom du projet</span><input autoFocus required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <label><span>Mode d’appel</span><select value={callingMode} disabled={project.status === "archived"} onChange={(e) => setCallingMode(e.target.value as AdminProjectCallingMode)}><option value="fake_softphone">Téléphone simulé</option><option value="browser_recording">Appel navigateur enregistré</option></select>{project.status === "archived" && <small>Réactivez le projet pour modifier ce réglage.</small>}</label>
    <div className={actionStyles.readonlyGrid}><div><span>Responsable propriétaire</span><strong>{project.account.name}</strong></div><div><span>Slug immuable</span><strong>{project.slug}</strong></div></div>
  </div>{update.error && <div className={styles.error}><AlertCircle size={16} />{adminProjectError(update.error, "Le projet n'a pas pu être modifié.")}</div>}<footer className={styles.dialogFooter}><button type="button" onClick={onClose}>Annuler</button><button className={styles.primary} disabled={update.isPending}>{update.isPending && <LoaderCircle className={styles.spinner} size={15} />}Enregistrer</button></footer></form></section></>;
}
