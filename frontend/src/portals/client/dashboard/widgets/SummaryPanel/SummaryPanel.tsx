import { AlertCircle, Settings } from "lucide-react";
import { useMemo } from "react";
import { useProject } from "@/app/providers/useProject";
import { useAutomationSummary } from "@/entities/automation/api/automation.queries";
import styles from "./SummaryPanel.module.css";

const DEFAULT_CHANGE = "+ 0 %";

type SummaryCard = {
  label: string;
  value: string;
  change: string;
  icon: typeof Settings;
  tone: string;
  danger?: boolean;
};

function buildAutomationCards(
  totalExecutions: number,
  failedExecutions: number,
): SummaryCard[] {
  return [
    {
      label: "Automatisations executees",
      value: totalExecutions.toLocaleString("fr-FR"),
      change: DEFAULT_CHANGE,
      icon: Settings,
      tone: styles.indigo,
    },
    {
      label: "Erreurs automation",
      value: failedExecutions.toLocaleString("fr-FR"),
      change: DEFAULT_CHANGE,
      icon: AlertCircle,
      tone: styles.red,
      danger: true,
    },
  ];
}

export default function SummaryPanel() {
  const { currentProject } = useProject();
  const { data, isLoading } = useAutomationSummary(
    currentProject?.id,
    "7_days",
  );

  const automationSummary = useMemo(() => {
    if (!data || data.length === 0) {
      return {
        totalExecutions: 0,
        failedExecutions: 0,
      };
    }

    return data.reduce(
      (acc, item) => ({
        totalExecutions: acc.totalExecutions + item.totalExecutions,
        failedExecutions: acc.failedExecutions + item.failedExecutions,
      }),
      { totalExecutions: 0, failedExecutions: 0 },
    );
  }, [data]);

  const cards = useMemo(() => {
    const automationCards = buildAutomationCards(
      automationSummary.totalExecutions,
      automationSummary.failedExecutions,
    );

    return [...automationCards];
  }, [automationSummary]);

  return (
    <aside className={styles.panel}>
      {cards.map((item) => {
        const Icon = item.icon;

        return (
          <div className={styles.item} key={item.label}>
            <span className={`${styles.icon} ${item.tone}`}>
              <Icon size={18} strokeWidth={2.5} />
            </span>

            <div className={styles.copy}>
              <strong>{isLoading ? "..." : item.value}</strong>
              <p>{item.label}</p>
            </div>

            <span className={item.danger ? styles.changeDanger : styles.change}>
              ↑ {item.change}
            </span>
          </div>
        );
      })}
    </aside>
  );
}
