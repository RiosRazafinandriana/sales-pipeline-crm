import { AlertCircle, CheckCircle2, Settings } from "lucide-react";
import { useMemo } from "react";
import { useProject } from "@/app/providers/useProject";
import { useAutomationSummary } from "@/entities/automation/api/automation.queries";
import styles from "./SummaryPanel.module.css";

type SummaryCard = {
  label: string;
  value: string;
  statusText: string;
  icon: typeof Settings;
  tone: string;
  isErrorCard?: boolean;
};

export default function SummaryPanel() {
  const { currentProject } = useProject();
  const { data, isLoading } = useAutomationSummary(
    currentProject?.id,
    "7_days",
  );

  const summary = useMemo(() => {
    if (!data || data.length === 0) {
      return { totalExecutions: 0, failedExecutions: 0 };
    }

    return data.reduce(
      (acc, item) => ({
        totalExecutions: acc.totalExecutions + item.totalExecutions,
        failedExecutions: acc.failedExecutions + item.failedExecutions,
      }),
      { totalExecutions: 0, failedExecutions: 0 },
    );
  }, [data]);

  const cards: SummaryCard[] = useMemo(() => {
    return [
      {
        label: "Automatisations exécutées",
        value: summary.totalExecutions.toLocaleString("fr-FR"),
        statusText: "Actif",
        icon: Settings,
        tone: styles.indigo,
      },
      {
        label: "Erreurs d'automatisation",
        value: summary.failedExecutions.toLocaleString("fr-FR"),
        statusText: summary.failedExecutions === 0 ? "Aucune" : "Attention",
        icon: AlertCircle,
        tone: styles.red,
        isErrorCard: true,
      },
    ];
  }, [summary]);

  return (
    <aside className={styles.panel}>
      {cards.map((item) => {
        const Icon = item.icon;

        return (
          <div className={styles.item} key={item.label}>
            <div className={styles.itemHeader}>
              <div className={styles.headerLeft}>
                <span className={`${styles.icon} ${item.tone}`}>
                  <Icon size={15} strokeWidth={2} />
                </span>
                <span className={styles.label}>{item.label}</span>
              </div>

              {/* Badge de statut plus pertinent qu'un "0%" inutile */}
              <span
                className={`${styles.badge} ${
                  item.isErrorCard
                    ? summary.failedExecutions === 0
                      ? styles.badgeSuccess
                      : styles.badgeDanger
                    : styles.badgeNeutral
                }`}
              >
                {item.isErrorCard && summary.failedExecutions === 0 && (
                  <CheckCircle2 size={10} />
                )}
                {item.statusText}
              </span>
            </div>

            {/* Gros chiffre d'impact en bas */}
            <div className={styles.value}>{isLoading ? "..." : item.value}</div>
          </div>
        );
      })}
    </aside>
  );
}
