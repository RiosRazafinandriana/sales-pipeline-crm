import type { LucideIcon } from "lucide-react";
import styles from "./StatsGrid.module.css";

type StatTone =
  | "violet"
  | "green"
  | "orange"
  | "blue"
  | "cyan"
  | "emerald"
  | "indigo"
  | "rose";

export interface StatCardProps {
  title: string;
  value: string;
  change?: string;
  supportingText?: string;
  icon: LucideIcon;
  tone: StatTone;
  points?: number[];
}

function getSparklineCoordinates(points: number[]) {
  const width = 132;
  const height = 28;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const step = width / (points.length - 1);

  return points.map((point, index) => ({
    x: index * step,
    y: height - ((point - min) / range) * height,
  }));
}

function buildPath(coordinates: Array<{ x: number; y: number }>) {
  return coordinates
    .map(
      ({ x, y }, index) =>
        `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`,
    )
    .join(" ");
}

export default function StatCard({
  title,
  value,
  change,
  supportingText,
  icon,
  tone,
  points,
}: StatCardProps) {
  const coordinates =
    points && points.length > 1 ? getSparklineCoordinates(points) : [];
  const path = buildPath(coordinates);
  const Icon = icon;
  return (
    <article className={`${styles.card} ${styles[tone]}`}>
      <div className={styles.cardHeader}>
        <span className={styles.icon} aria-hidden="true">
          <Icon size={15} strokeWidth={2.4} />
        </span>
        <span className={styles.title}>{title}</span>
      </div>

      <strong className={styles.value}>{value}</strong>

      {change ? (
        <div className={styles.changeRow}>
          <span className={styles.change}>{change}</span>
          <span>vs periode precedente</span>
        </div>
      ) : supportingText ? (
        <p className={styles.supportingText}>{supportingText}</p>
      ) : null}

      {coordinates.length > 1 && (
        <svg
          className={styles.sparkline}
          viewBox="0 0 132 28"
          preserveAspectRatio="none"
        >
          <path className={styles.sparklineGlow} d={path} />
          <path className={styles.sparklineLine} d={path} />
          {coordinates.map(({ x, y }, index) => (
            <circle
              key={`${x}-${y}-${index}`}
              className={styles.sparklineDot}
              cx={x}
              cy={y}
              r="1.7"
            />
          ))}
        </svg>
      )}
    </article>
  );
}
