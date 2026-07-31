import type {
  CommercialAction,
  CommercialLead,
  KanbanStage,
  LeadBadge,
} from "../commercialDashboard.types";
import { ActionCard } from "./ActionCard";
import styles from "../CommercialActionsPage.module.css";

type KanbanColumnProps = {
  stage: KanbanStage;
  leads: CommercialLead[];
  actions: CommercialAction[];
  onOpenLead: (lead: CommercialLead) => void;
  onPrimaryAction: (lead: CommercialLead, action: CommercialAction) => void;
  onSecondaryAction: (
    lead: CommercialLead,
    action: CommercialAction,
    label: string,
  ) => void;
  // Les props suivantes ne sont plus utilisées par ActionCard directement
  // onCallLead: (lead: CommercialLead) => void;
  // onCreateQuote: (lead: CommercialLead) => void;
  // onDownloadQuote: (lead: CommercialLead) => void;
  // downloadingQuoteId?: string | null;
  // justMovedLeadId?: string | null;
  currentUserId: string;
};

export function KanbanColumn({
  stage,
  leads,
  actions,
  onOpenLead: onOpenDetails,
  onPrimaryAction,
  onSecondaryAction,
  currentUserId,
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
          leads.map((lead) => {
            const leadAction = actions.find((a) => a.leadId === lead.id);
            const leadBadges: LeadBadge[] = [];

            if (!leadAction) {
              // Optionnel : afficher une carte simple si aucune action n'est définie
              return null;
            }

            return (
              <ActionCard
                key={lead.id}
                lead={lead}
                action={leadAction}
                onPrimary={onPrimaryAction}
                onOpenDetails={onOpenDetails}
                onSecondary={onSecondaryAction}
                badges={leadBadges}
                currentUserId={currentUserId}
              />
            );
          })
        ) : (
          <div className={styles.emptyColumn}>Aucun lead pour ces filtres.</div>
        )}
      </div>
    </section>
  );
}
