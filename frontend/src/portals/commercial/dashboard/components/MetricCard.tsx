import type { LucideIcon } from "lucide-react";
import styles from "../CommercialDashboardPage.module.css";

type MetricCardProps = {
  label: string;
  value: number;
  caption: string;
  icon: LucideIcon;
  tone: "blue" | "amber" | "cyan" | "teal";
};

export function MetricCard({
  label,
  value,
  caption,
  icon: Icon,
  tone,
}: MetricCardProps) {
  return (
    <article className={`${styles.metricCard} ${styles[`metric${tone}`]}`}>
      <div>
        <span className={styles.metricLabel}>{label}</span>
        <strong className={styles.metricValue}>{value}</strong>
        <span className={styles.metricCaption}>{caption}</span>
      </div>
      <span className={styles.metricIcon} aria-hidden="true">
        <Icon size={24} strokeWidth={1.7} />
      </span>
    </article>
  );
}
