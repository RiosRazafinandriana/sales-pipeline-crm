import type { CommercialLead, KanbanStage } from "../commercialDashboard.types";
import { LeadCard } from "./LeadCard";
import styles from "../CommercialDashboardPage.module.css";

type KanbanColumnProps = {
  stage: KanbanStage;
  leads: CommercialLead[];
  onOpenLead: (lead: CommercialLead) => void;
  onCallLead: (lead: CommercialLead) => void;
  onCreateQuote: (lead: CommercialLead) => void;
  onDownloadQuote: (lead: CommercialLead) => void;
  downloadingQuoteId?: string | null;
  justMovedLeadId?: string | null;
};

export function KanbanColumn({
  stage,
  leads,
  onOpenLead,
  onCallLead,
  onCreateQuote,
  onDownloadQuote,
  downloadingQuoteId,
  justMovedLeadId,
}: KanbanColumnProps) {
  return (
    <section
      className={`${styles.kanbanColumn} ${
        stage.tone === "success"
          ? styles.kanbanColumnSuccess
          : styles.kanbanColumnWarning
      }`}
      aria-labelledby={`stage-${stage.id}`}
    >
      <header className={styles.columnHeader}>
        <h2 id={`stage-${stage.id}`}>{stage.label}</h2>
        <span>{leads.length}</span>
      </header>

      <div className={styles.columnCards}>
        {leads.length > 0 ? (
          leads.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              onOpen={onOpenLead}
              onCall={onCallLead}
              onCreateQuote={onCreateQuote}
              onDownloadQuote={onDownloadQuote}
              isDownloadingQuote={lead.quote?.id === downloadingQuoteId}
              justMoved={lead.id === justMovedLeadId}
            />
          ))
        ) : (
          <div className={styles.emptyColumn}>Aucun lead pour ces filtres.</div>
        )}
      </div>
    </section>
  );
}
