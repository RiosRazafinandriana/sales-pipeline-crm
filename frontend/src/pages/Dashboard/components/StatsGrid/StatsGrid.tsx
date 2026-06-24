import { useEffect, useState } from "react";
import StatCard, { type StatCardProps } from "./StatCard";
import styles from "./StatsGrid.module.css";
import { getStats } from "./stats.api";

export default function StatsGrid() {
  const [stats, setStats] = useState<StatCardProps[]>([]);

  useEffect(() => {
    getStats().then(setStats);
  }, []);
  return (
    <div className={styles.grid}>
      {stats.map((stat) => (
        <StatCard key={stat.title} {...stat} />
      ))}
    </div>
  );
}
