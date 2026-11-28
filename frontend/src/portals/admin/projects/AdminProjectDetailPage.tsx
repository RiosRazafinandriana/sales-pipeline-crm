import { AlertCircle, Archive, ArrowLeft, FolderKanban, ListChecks, Pencil, RotateCcw, Users, X } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useAdminProject } from "@/entities/admin-project/api/adminProject.queries";
import { AdminProjectCommercialsDialog } from "./AdminProjectCommercialsDialog";
import { AdminProjectEditDialog } from "./AdminProjectEditDialog";
import { AdminProjectStatusDialog } from "./AdminProjectStatusDialog";
import styles from "./AdminProjects.module.css";
import actionStyles from "./AdminProjectActions.module.css";

const CUSTOM_FIELD_TYPE_LABELS = {
  text: "Texte",
  number: "Nombre",
  boolean: "Oui / Non",
  date: "Date",
} as const;

export default function AdminProjectDetailPage() {
  const { projectId } = useParams();
  const query = useAdminProject(projectId);
  const [dialog, setDialog] = useState<"edit" | "commercials" | "archive" | "reactivate" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  if (query.isLoading) return <section className={styles.page}><div className={styles.state}><span className={styles.spinner} /><h2>Chargement du projet</h2></div></section>;
  if (query.error || !query.data) return <section className={styles.page}><Link className={styles.backLink} to="/admin/projects"><ArrowLeft size={16} />Retour aux projets</Link><div className={styles.state}><AlertCircle size={26} /><h2>Projet introuvable</h2><p>{adminProjectError(query.error, "Le projet n'a pas pu être chargé.")}</p></div></section>;
  const project = query.data;
  return <section className={styles.page}><Link className={styles.backLink} to="/admin/projects"><ArrowLeft size={16} />Retour aux projets</Link>
    {message && <div className={styles.notice}>{message}<button aria-label="Fermer" onClick={() => setMessage(null)}><X size={15} /></button></div>}
    <header className={styles.detailHeader}><div className={styles.projectIcon}><FolderKanban /></div><div><span>{project.account.name}</span><h1>{project.name}</h1><p>{project.slug}</p></div><div className={actionStyles.detailActions}><button onClick={() => setDialog("edit")}><Pencil size={15} />Modifier</button>{project.status === "active" ? <button className={actionStyles.archiveButton} onClick={() => setDialog("archive")}><Archive size={15} />Archiver</button> : <button className={actionStyles.reactivateButton} disabled={!project.account.isActive} title={!project.account.isActive ? "Réactivez d’abord le responsable propriétaire" : undefined} onClick={() => setDialog("reactivate")}><RotateCcw size={15} />Réactiver</button>}</div><span className={project.status === "active" ? styles.active : styles.archived}>{project.status === "active" ? "Actif" : "Archivé"}</span></header>
    <div className={styles.detailGrid}><article><h2>Identité</h2><dl><div><dt>Responsable propriétaire</dt><dd>{project.account.name}</dd></div><div><dt>Slug</dt><dd>{project.slug}</dd></div><div><dt>Mode d’appel</dt><dd>{project.callingMode === "browser_recording" ? "Navigateur enregistré" : "Téléphone simulé"}</dd></div><div><dt>Créé le</dt><dd>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(project.createdAt))}</dd></div><div><dt>Dernière modification</dt><dd>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(project.updatedAt))}</dd></div></dl></article><article><div className={styles.detailCardHeader}><h2><Users size={17} />Commerciaux affectés</h2><button onClick={() => setDialog("commercials")}><Pencil size={14} />Gérer</button></div>{project.assignedCommercials.length === 0 ? <p className={styles.muted}>Aucun commercial affecté.</p> : <ul className={styles.commercialList}>{project.assignedCommercials.map((commercial) => <li key={commercial.id}><span>{commercial.name}</span><small>{commercial.isActive ? "Actif" : "Inactif"}</small></li>)}</ul>}</article><article className={styles.customFieldsDetail}><details className={styles.customFieldsDisclosure}><summary><span className={styles.customFieldsSummaryTitle}><ListChecks size={17} /><strong>Champs personnalisés</strong></span><small>{project.customFields.length} champ{project.customFields.length > 1 ? "s" : ""}</small></summary><div className={styles.customFieldsDisclosureContent}>{project.customFields.length === 0 ? <p className={styles.muted}>Aucun champ personnalisé configuré.</p> : <ul className={styles.customFieldDetailList}>{project.customFields.map((field) => <li key={field.key}><div><strong>{field.label}</strong><code>{field.key}</code></div><div className={styles.customFieldBadges}><span>{field.type ? CUSTOM_FIELD_TYPE_LABELS[field.type] : "Non typé (hérité)"}</span><span>{field.required ? "Obligatoire" : "Facultatif"}</span>{field.hasValues && <span>Données existantes</span>}</div></li>)}</ul>}</div></details></article></div>
    {dialog === "edit" && <AdminProjectEditDialog project={project} onClose={() => setDialog(null)} onSaved={setMessage} />}
    {dialog === "commercials" && <AdminProjectCommercialsDialog project={project} onClose={() => setDialog(null)} onSaved={setMessage} />}
    {(dialog === "archive" || dialog === "reactivate") && <AdminProjectStatusDialog project={project} mode={dialog} onClose={() => setDialog(null)} onSaved={setMessage} />}
  </section>;
}
