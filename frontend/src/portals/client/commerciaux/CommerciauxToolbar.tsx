import { Search, X } from "lucide-react";
import type { Project } from "@/entities/project/model/project.types";
import styles from "./CommerciauxPage.module.css";
import {
  NO_PROJECT,
  type CommercialFilters,
  type SortOrder,
  type StatusFilter,
} from "./commercialFilters";

type Props = {
  filters: CommercialFilters;
  projects: Project[];
  onChange: (filters: CommercialFilters) => void;
};

export function CommerciauxToolbar({ filters, projects, onChange }: Props) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.searchBox}>
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          value={filters.search}
          placeholder="Rechercher un nom ou un email"
          aria-label="Rechercher un commercial"
          onChange={(event) =>
            onChange({ ...filters, search: event.target.value })
          }
        />
        {filters.search && (
          <button
            type="button"
            aria-label="Effacer la recherche"
            onClick={() => onChange({ ...filters, search: "" })}
          >
            <X size={14} />
          </button>
        )}
      </div>

      <label className={styles.select}>
        <span>Statut</span>
        <select
          value={filters.status}
          onChange={(event) =>
            onChange({ ...filters, status: event.target.value as StatusFilter })
          }
        >
          <option value="all">Tous</option>
          <option value="active">Actifs</option>
          <option value="inactive">Inactifs</option>
        </select>
      </label>

      <label className={styles.select}>
        <span>Projet</span>
        <select
          value={filters.projectId}
          onChange={(event) =>
            onChange({ ...filters, projectId: event.target.value })
          }
        >
          <option value="all">Tous les projets</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
          <option value={NO_PROJECT}>Sans projet</option>
        </select>
      </label>

      <label className={styles.select}>
        <span>Tri</span>
        <select
          value={filters.sort}
          onChange={(event) =>
            onChange({ ...filters, sort: event.target.value as SortOrder })
          }
        >
          <option value="name-asc">Nom A vers Z</option>
          <option value="name-desc">Nom Z vers A</option>
          <option value="recent">Plus récents</option>
          <option value="oldest">Plus anciens</option>
        </select>
      </label>
    </div>
  );
}
