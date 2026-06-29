import { AlertCircle, CheckSquare, Hourglass, Mail, Settings } from "lucide-react";
import styles from "./SummaryPanel.module.css";

const summaryItems = [
  {
    label: "Automatisations executees",
    value: "248",
    change: "+ 18,6%",
    icon: Settings,
    tone: styles.indigo,
  },
  {
    label: "Devis detectes",
    value: "128",
    change: "+ 20,1%",
    icon: Mail,
    tone: styles.cyan,
  },
  {
    label: "Relances a valider",
    value: "76",
    change: "+ 12,4%",
    icon: Hourglass,
    tone: styles.gold,
  },
  {
    label: "Relances envoyees",
    value: "48",
    change: "+ 16,8%",
    icon: CheckSquare,
    tone: styles.green,
  },
  {
    label: "Erreurs automation",
    value: "5",
    change: "2",
    icon: AlertCircle,
    tone: styles.red,
    danger: true,
  },
];

export default function SummaryPanel() {
  return (
    <aside className={styles.panel}>
      {summaryItems.map((item) => {
        const Icon = item.icon;

        return (
          <div className={styles.item} key={item.label}>
            <span className={`${styles.icon} ${item.tone}`}>
              <Icon size={18} strokeWidth={2.5} />
            </span>

            <div className={styles.copy}>
              <strong>{item.value}</strong>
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
