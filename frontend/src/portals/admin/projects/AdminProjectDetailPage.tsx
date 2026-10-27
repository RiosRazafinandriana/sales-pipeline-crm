import { AlertCircle, ArrowLeft, FolderKanban, Users } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { adminProjectError } from "@/entities/admin-project/api/adminProject.api";
import { useAdminProject } from "@/entities/admin-project/api/adminProject.queries";
import styles from "./AdminProjects.module.css";

export default function AdminProjectDetailPage() {
  const { projectId } = useParams();
  const query = useAdminProject(projectId);
  if (query.isLoading) return <section className={styles.page}><div className={styles.state}><span className={styles.spinner} /><h2>Chargement du projet</h2></div></section>;
  if (query.error || !query.data) return <section className={styles.page}><Link className={styles.backLink} to="/admin/projects"><ArrowLeft size={16} />Retour aux projets</Link><div className={styles.state}><AlertCircle size={26} /><h2>Projet introuvable</h2><p>{adminProjectError(query.error, "Le projet n'a pas pu être chargé.")}</p></div></section>;
  const project = query.data;
  return <section className={styles.page}><Link className={styles.backLink} to="/admin/projects"><ArrowLeft size={16} />Retour aux projets</Link><header className={styles.detailHeader}><div className={styles.projectIcon}><FolderKanban /></div><div><span>{project.account.name}</span><h1>{project.name}</h1><p>{project.slug}</p></div><span className={project.status === "active" ? styles.active : styles.archived}>{project.status === "active" ? "Actif" : "Archivé"}</span></header><div className={styles.detailGrid}><article><h2>Identité</h2><dl><div><dt>Client propriétaire</dt><dd>{project.account.name}</dd></div><div><dt>Slug</dt><dd>{project.slug}</dd></div><div><dt>Mode d’appel</dt><dd>{project.callingMode === "browser_recording" ? "Navigateur enregistré" : "Téléphone simulé"}</dd></div><div><dt>Créé le</dt><dd>{new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(project.createdAt))}</dd></div></dl></article><article><h2><Users size={17} />Commerciaux affectés</h2>{project.assignedCommercials.length === 0 ? <p className={styles.muted}>Aucun commercial affecté.</p> : <ul className={styles.commercialList}>{project.assignedCommercials.map((commercial) => <li key={commercial.id}><span>{commercial.name}</span><small>{commercial.isActive ? "Actif" : "Inactif"}</small></li>)}</ul>}</article></div></section>;
}
