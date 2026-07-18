import { Search, X } from "lucide-react";
import styles from "./LeadsTable.module.css";

interface LeadsToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onApply: () => void;
  onClear: () => void;
}

export default function LeadsToolbar({
  searchTerm,
  onSearchChange,
  onApply,
  onClear,
}: LeadsToolbarProps) {
  function handleSearchKeyDown(
    event: React.KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key === "Enter") onApply();
  }

  return (
    <div className={styles.toolbar}>
      <label className={styles.searchBox}>
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          placeholder="Rechercher un lead…"
          value={searchTerm}
          onChange={(event) => onSearchChange(event.target.value)}
          onKeyDown={handleSearchKeyDown}
        />
        {searchTerm && (
          <button
            type="button"
            className={styles.clearSearch}
            onClick={onClear}
            aria-label="Effacer la recherche"
          >
            <X size={11} />
          </button>
        )}
      </label>

      <button
        className={styles.searchApplyButton}
        type="button"
        onClick={onApply}
      >
        <Search size={13} />
        <span>Rechercher</span>
      </button>
    </div>
  );
}
