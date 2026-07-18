import { useEffect, useMemo } from "react";
import {
  Banknote,
  FileText,
  Percent,
  Magnet,
  Send,
  FileCheck,
  Users,
} from "lucide-react";
import StatCard, { type StatCardProps } from "./StatCard";
import { useProject } from "@/app/providers/useProject";
import { useDashboardStats } from "@/entities/activity/api/activity.queries";
import type { DashboardStats } from "@/entities/activity/model/activity.types";
import styles from "./StatsGrid.module.css";

type StatsGridProps = {
  onLoadingChange?: (loading: boolean) => void;
};

const DEFAULT_CHANGE = "+ 0 %";

const fallbackPoints = {
  nouveauxLeads: [17, 21, 20, 28, 25, 31, 29, 36, 34, 39, 35, 43, 40],
  agents: [21, 24, 22, 27, 25, 29, 26, 32, 30, 36, 33, 38, 35],
};

function formatCurrency(value: number): string {
  return `${value.toLocaleString("fr-FR")} €`;
}

function mapStatsToCards(data: DashboardStats): StatCardProps[] {
  const { stats, newLead, commerciauxCount } = data;

  return [
    {
      title: "C.A potentiel",
      value: formatCurrency(stats.chiffreAffaires.currentValue),
      change: `+${stats.chiffreAffaires.evolutionPercentage} %`,
      icon: Banknote,
      tone: "violet",
      points: stats.chiffreAffaires.chartPoints,
    },
    {
      title: "Total devis",
      value: String(stats.totalDevis.currentValue),
      change: `+${stats.totalDevis.evolutionPercentage} %`,
      icon: FileText,
      tone: "green",
      points: stats.totalDevis.chartPoints,
    },
    {
      title: "Taux d'engagement",
      value: `${stats.tauxEngagement.currentValue} %`,
      change: `+${stats.tauxEngagement.evolutionPercentage} %`,
      icon: Percent,
      tone: "orange",
      points: stats.tauxEngagement.chartPoints,
    },
    {
      title: "Nouveaux leads",
      value: String(newLead.total),
      change: `+${newLead.evolutionPercentage} %`,
      icon: Magnet,
      tone: "blue",
      points: newLead.chartPoints.length
        ? newLead.chartPoints
        : fallbackPoints.nouveauxLeads,
    },
    {
      title: "Devis envoyés",
      value: String(stats.devisEnvoyes.currentValue),
      change: `+${stats.devisEnvoyes.evolutionPercentage} %`,
      icon: Send,
      tone: "cyan",
      points: stats.devisEnvoyes.chartPoints,
    },
    {
      title: "Devis signés",
      value: String(stats.devisAcceptes.currentValue),
      change: `+${stats.devisAcceptes.evolutionPercentage} %`,
      icon: FileCheck,
      tone: "emerald",
      points: stats.devisAcceptes.chartPoints,
    },
    {
      title: "Agents commerciaux en place",
      value: String(commerciauxCount),
      change: DEFAULT_CHANGE,
      icon: Users,
      tone: "indigo",
      points: fallbackPoints.agents,
    },
  ];
}

export default function StatsGrid({ onLoadingChange }: StatsGridProps) {
  const { currentProject } = useProject();
  const { data, isLoading, error } = useDashboardStats(currentProject?.id);

  const stats = useMemo(() => (data ? mapStatsToCards(data) : []), [data]);

  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  if (isLoading) {
    return null;
  }

  if (error) {
    return <p>Impossible de charger les statistiques.</p>;
  }

  return (
    <div className={styles.grid}>
      {stats.map((stat) => (
        <StatCard key={stat.title} {...stat} />
      ))}
    </div>
  );
}
