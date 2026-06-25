import { Filter, Search } from "lucide-react";
import styles from "./LeadsTable.module.css";

// Définition des types pour les props
interface LeadsToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  qualificationFilter: string;
  onStatusChange: (value: string) => void;
}

export default function LeadsToolbar({
  searchTerm,
  onSearchChange,
  qualificationFilter,
  onStatusChange,
}: LeadsToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {/* Select lié à l'état statusFilter */}
      <select 
        className={styles.statusSelect} 
        aria-label="Filtrer par statut"
        value={qualificationFilter}
        onChange={(e) => onStatusChange(e.target.value)}
      >
        <option value="Tous">Tous les qualifications</option>
        <option value="Chaud">Chaud</option>
        <option value="Tiede">Tiede</option>
        <option value="Froid">Froid</option>
        <option value="A relancer">A relancer</option>
      </select>

     
      <label className={styles.searchBox}>
        <Search size={14} aria-hidden="true" />
        <input 
          type="search" 
          placeholder="Rechercher un lead..." 
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </label>

      <button className={styles.filterButton} type="button">
        <Filter size={14} />
        <span>Filtres</span>
      </button>
    </div>
  );
}