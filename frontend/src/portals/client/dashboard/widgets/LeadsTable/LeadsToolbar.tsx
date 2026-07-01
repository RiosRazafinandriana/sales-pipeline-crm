import { Filter, Search, X, Check, ChevronDown } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import styles from "./LeadsTable.module.css";

interface LeadsToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  // qualificationFilter: string;
  // onStatusChange: (value: string) => void;
  minPrice: number | "";
  maxPrice: number | "";
  onMinPriceChange: (value: number | "") => void;
  onMaxPriceChange: (value: number | "") => void;
  devisStatus: string;
  onDevisStatusChange: (value: string) => void;
  onApply: () => void;
  onReset: () => void;
}

export default function LeadsToolbar({
  searchTerm,
  onSearchChange,
  // qualificationFilter,
  // onStatusChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  devisStatus,
  onDevisStatusChange,
  onApply,
  onReset,
}: LeadsToolbarProps) {
  const [showFilters, setShowFilters] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeFilterCount = [
    minPrice !== "",
    maxPrice !== "",
    devisStatus !== "Tous",
  ].filter(Boolean).length;

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowFilters(false);
      }
    }
    if (showFilters) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showFilters]);

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") onApply();
  }

  function handleApplyAndClose() {
    onApply();
    setShowFilters(false);
  }

  function handleResetAndClose() {
    onReset();
    setShowFilters(false);
  }

  return (
    <div className={styles.toolbar}>
      {/* Qualification select */}
      {/* <select
        className={styles.statusSelect}
        aria-label="Filtrer par qualification"
        value={qualificationFilter}
        onChange={(e) => {
          onStatusChange(e.target.value);
          onApply();
        }}
      >
        <option value="Tous">Toutes qualifications</option>
        <option value="Chaud">🔥 Chaud</option>
        <option value="Tiede">〜 Tiède</option>
        <option value="Froid">❄ Froid</option>
        <option value="A relancer">↩ À relancer</option>
      </select> */}

      {/* Search input + button */}
      <label className={styles.searchBox}>
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          placeholder="Rechercher un lead…"
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={handleSearchKeyDown}
        />
        {searchTerm && (
          <button
            type="button"
            className={styles.clearSearch}
            onClick={() => {
              onSearchChange("");
            }}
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

      {/* Filters dropdown */}
      <div className={styles.filterDropdownWrapper} ref={dropdownRef}>
        <button
          className={`${styles.filterButton} ${activeFilterCount > 0 ? styles.filterButtonActive : ""}`}
          type="button"
          onClick={() => setShowFilters((v) => !v)}
        >
          <Filter size={13} />
          <span>Filtres</span>
          {activeFilterCount > 0 && (
            <span className={styles.filterCount}>{activeFilterCount}</span>
          )}
          <ChevronDown
            size={12}
            className={styles.filterChevron}
            style={{
              transform: showFilters ? "rotate(180deg)" : "rotate(0deg)",
            }}
          />
        </button>

        {showFilters && (
          <div className={styles.filtersDropdown}>
            <div className={styles.filtersDropdownHeader}>
              <span>Filtres avancés</span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  className={styles.resetLink}
                  onClick={handleResetAndClose}
                >
                  <X size={11} />
                  Réinitialiser
                </button>
              )}
            </div>

            <div className={styles.filtersDropdownBody}>
              {/* Prix */}
              <div className={styles.filterField}>
                <label className={styles.filterFieldLabel}>
                  Montant devis (€)
                </label>
                <div className={styles.priceRange}>
                  <input
                    type="number"
                    className={styles.priceInput}
                    placeholder="Min"
                    min={0}
                    value={minPrice}
                    onChange={(e) =>
                      onMinPriceChange(
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                    onKeyDown={(e) =>
                      e.key === "Enter" && handleApplyAndClose()
                    }
                  />
                  <span className={styles.priceSep}>—</span>
                  <input
                    type="number"
                    className={styles.priceInput}
                    placeholder="Max"
                    min={0}
                    value={maxPrice}
                    onChange={(e) =>
                      onMaxPriceChange(
                        e.target.value === "" ? "" : Number(e.target.value),
                      )
                    }
                    onKeyDown={(e) =>
                      e.key === "Enter" && handleApplyAndClose()
                    }
                  />
                </div>
              </div>

              {/* Statut devis */}
              <div className={styles.filterField}>
                <label className={styles.filterFieldLabel}>
                  Statut du devis
                </label>
                <div className={styles.devisStatusGrid}>
                  {[
                    { value: "Tous", label: "Tous" },
                    { value: "en_attente", label: "En attente" },
                    { value: "envoye", label: "Envoyé" },
                    { value: "signe", label: "Signé" },
                    { value: "refuse", label: "Refusé" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`${styles.devisStatusChip} ${devisStatus === opt.value ? styles.devisStatusChipActive : ""}`}
                      onClick={() => onDevisStatusChange(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.filtersDropdownFooter}>
              <button
                type="button"
                className={styles.applyButton}
                onClick={handleApplyAndClose}
              >
                <Check size={13} />
                Appliquer les filtres
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
