import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./LeadsTable.module.css";

interface LeadsPaginationProps {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export default function LeadsPagination({
  currentPage,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}: LeadsPaginationProps) {
  
  const totalPages = Math.ceil(totalItems / pageSize) || 1;

  
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <footer className={styles.pagination}>
      <p>
        Affichage de {startItem} à {endItem} sur {totalItems} lead{totalItems > 1 ? "s" : ""}
      </p>

      <div className={styles.paginationControls}>
        <button 
          className={styles.iconButton} 
          type="button" 
          aria-label="Page précédente"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft size={15} />
        </button>

        {/* Page courante / Total */}
        <span className={styles.pageIndicator}>
          Page {currentPage} sur {totalPages}
        </span>


        <button 
          className={styles.iconButton} 
          type="button" 
          aria-label="Page suivante"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronRight size={15} />
        </button>
      </div>


      <select 
        className={styles.pageSize} 
        aria-label="Nombre de leads par page"
        value={pageSize}
        onChange={(e) => onPageSizeChange(Number(e.target.value))}
      >
        <option value={10}>10 / page</option>
        <option value={25}>25 / page</option>
        <option value={50}>50 / page</option>
      </select>
    </footer>
  );
}
