import { useEffect, useState } from "react";
import StatCard, { type StatCardProps } from "./StatCard";
import { getStats } from "./stats.api";
import styles from "./StatsGrid.module.css";

type StatsGridProps = {
  onLoadingChange?: (loading: boolean) => void;
};

export default function StatsGrid({ onLoadingChange }: StatsGridProps) {
  const [stats, setStats] = useState<StatCardProps[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onLoadingChange?.(true);

    getStats()
      .then(setStats)
      .catch((error) => {
        setError(error.message);
      })
      .finally(() => {
        setLoading(false);
        onLoadingChange?.(false);
      });
  }, [onLoadingChange]);

  if (loading) {
    return null;
  }

  if (error) {
    return <p>{error}</p>;
  }

  return (
    <div className={styles.grid}>
      {stats.map((stat) => (
        <StatCard key={stat.title} {...stat} />
      ))}
    </div>
  );
}