import { ArrowRight, FolderKanban } from "lucide-react";
import type { Project } from "@/entities/project/model/project.types";
import styles from "./ProjectSelectionModal.module.css";

type ProjectSelectionModalProps = {
  projects: Project[];
  onSelect: (projectId: string) => void;
};

export function ProjectSelectionModal({
  projects,
  onSelect,
}: ProjectSelectionModalProps) {
  return (
    <div className={styles.backdrop} role="presentation">
      <section
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-selection-title"
      >
        <div className={styles.iconWrap}>
          <FolderKanban size={24} aria-hidden="true" />
        </div>
        <h2 id="project-selection-title">Choisissez votre projet</h2>
        <p className={styles.description}>
          Sélectionnez le projet sur lequel vous souhaitez travailler.
        </p>

        <div className={styles.projectList}>
          {projects.map((project, index) => (
            <button
              key={project.id}
              className={styles.projectButton}
              type="button"
              onClick={() => onSelect(project.id)}
              autoFocus={index === 0}
            >
              <span className={styles.projectInitial}>
                {project.name.slice(0, 1).toUpperCase()}
              </span>
              <span className={styles.projectInfo}>
                <strong>{project.name}</strong>
                <small>{project.slug}</small>
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
