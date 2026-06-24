import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./LeadsTable.module.css";

export default function LeadsPagination() {
  return (
    <footer className={styles.pagination}>
      <p>Affichage de 1 a 6 sur 248 leads</p>

      <div className={styles.paginationControls}>
        <button className={styles.iconButton} type="button" aria-label="Page precedente">
          <ChevronLeft size={15} />
        </button>
        <button className={styles.pageButtonActive} type="button">
          1
        </button>
        <button className={styles.pageButton} type="button">
          2
        </button>
        <button className={styles.pageButton} type="button">
          3
        </button>
        <span>...</span>
        <button className={styles.pageButton} type="button">
          42
        </button>
        <button className={styles.iconButton} type="button" aria-label="Page suivante">
          <ChevronRight size={15} />
        </button>
      </div>

      <select className={styles.pageSize} aria-label="Nombre de leads par page">
        <option>10 / page</option>
        <option>25 / page</option>
        <option>50 / page</option>
      </select>
    </footer>
  );
}
