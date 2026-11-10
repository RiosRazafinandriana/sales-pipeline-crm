import { AlertCircle, Archive, LoaderCircle, RotateCcw, X } from "lucide-react";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useProjectArchiveImpact, useSetAdminProjectStatus } from "@/entities/admin-project/api/adminProject.queries";
import type { AdminProjectDetail } from "@/entities/admin-project/model/adminProject.types";
import styles from "./AdminProjects.module.css";
import actionStyles from "./AdminProjectActions.module.css";

type Props = { project: AdminProjectDetail; mode: "archive" | "reactivate"; onClose: () => void; onSaved: (message: string) => void };

export function AdminProjectStatusDialog({ project, mode, onClose, onSaved }: Props) {
  const impact = useProjectArchiveImpact(project.id, mode === "archive");
  const mutation = useSetAdminProjectStatus();
  const archive = mode === "archive";
  const confirm = async () => {
    try {
      await mutation.mutateAsync({ id: project.id, status: archive ? "archived" : "active" });
      onSaved(archive ? `Le projet ${project.name} est archivé.` : `Le projet ${project.name} est réactivé.`); onClose();
    } catch { /* erreur affichée dans le dialogue */ }
  };
  const error = mutation.error ?? impact.error;
  const counts = impact.data?.counts;
  return <><button className={styles.backdrop} aria-label="Fermer" onClick={() => !mutation.isPending && onClose()} /><section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="status-project-title"><header className={styles.dialogHeader}><div>{archive ? <Archive size={20} /> : <RotateCcw size={20} />}<div><h2 id="status-project-title">{archive ? "Archiver" : "Réactiver"} {project.name}</h2><p>{archive ? "Les données et affectations seront conservées." : "Les accès précédents seront restaurés."}</p></div></div><button aria-label="Fermer" disabled={mutation.isPending} onClick={onClose}><X size={18} /></button></header><div className={styles.formBody}>
    {archive ? impact.isLoading ? <div className={actionStyles.inlineLoading}><span className={styles.spinner} />Analyse des dépendances…</div> : counts && <><p className={actionStyles.confirmText}>Le projet disparaîtra des portails responsable et commercial.</p><div className={actionStyles.impactGrid}><div><strong>{counts.assignedCommercials}</strong><span>Commerciaux</span></div><div><strong>{counts.qualifiedLeads}</strong><span>Leads</span></div><div><strong>{counts.quotes}</strong><span>Devis</span></div><div><strong>{counts.appointments}</strong><span>Rendez-vous</span></div><div><strong>{counts.pendingFollowUps}</strong><span>Relances en attente</span></div></div>{impact.data?.warnings.map((warning) => <p key={warning} className={actionStyles.warning}>{warning}</p>)}</> : <p className={actionStyles.confirmText}>Les utilisateurs précédemment autorisés pourront de nouveau accéder au projet.</p>}
  </div>{error && <div className={styles.error}><AlertCircle size={16} />{adminProjectError(error, `Le projet n'a pas pu être ${archive ? "archivé" : "réactivé"}.`)}</div>}<footer className={styles.dialogFooter}><button type="button" onClick={onClose}>Annuler</button><button className={archive ? actionStyles.danger : styles.primary} disabled={mutation.isPending || (archive && !impact.data)} onClick={() => void confirm()}>{mutation.isPending && <LoaderCircle className={styles.spinner} size={15} />}{archive ? "Confirmer l’archivage" : "Réactiver le projet"}</button></footer></section></>;
}
