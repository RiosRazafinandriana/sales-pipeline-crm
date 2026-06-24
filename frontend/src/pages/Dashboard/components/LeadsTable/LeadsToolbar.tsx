import { Filter, Search } from "lucide-react";
import styles from "./LeadsTable.module.css";

export default function LeadsToolbar() {
  return (
    <div className={styles.toolbar}>
      <select className={styles.statusSelect} aria-label="Filtrer par statut">
        <option>Tous les statuts</option>
        <option>Chaud</option>
        <option>Tiede</option>
        <option>Froid</option>
        <option>A relancer</option>
      </select>

      <label className={styles.searchBox}>
        <Search size={14} aria-hidden="true" />
        <input type="search" placeholder="Rechercher un lead..." />
      </label>

      <button className={styles.filterButton} type="button">
        <Filter size={14} />
        <span>Filtres</span>
      </button>
    </div>
  );
}
