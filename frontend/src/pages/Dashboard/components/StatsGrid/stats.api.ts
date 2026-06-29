// src/pages/Dashboard/components/StatsGrid/stats.api.ts
import {
  Banknote,
  FileText,
  Percent,
  Magnet,
  Send,
  FileCheck,
  Users,
} from "lucide-react";

import type { StatCardProps } from "./StatCard";
import apiClient from "../../../../config/apiClient"; // Ajuste le chemin si nécessaire

type StatMetric = {
  currentValue: number;
  evolutionPercentage: number;
  chartPoints: number[];
};

type ApiStats = {
  chiffreAffaires: StatMetric;
  totalDevis: StatMetric;
  devisEnvoyes: StatMetric;
  devisAcceptes: StatMetric;
  tauxEngagement: StatMetric;
};

type ApiStatsResponse = {
  success: boolean;
  data: {
    stats: ApiStats;
  };
};

type ApiNewLeadsCountResponse = {
  success: boolean;
  data: {
    total: number;
    evolutionPercentage: number;
    chartPoints: number[];
  };
};

type ApiCommerciauxCountResponse = {
  success: boolean;
  data: number;
};

const DEFAULT_CHANGE = "+ 0 %";

const points = {
  engagement: [31, 25, 29, 20, 38, 28, 24, 37, 27, 34, 41, 35, 39],
  nouveauxLeads: [17, 21, 20, 28, 25, 31, 29, 36, 34, 39, 35, 43, 40],
  devisEnvoyes: [20, 25, 24, 31, 29, 35, 33, 38, 32, 41, 37, 43, 39],
  devisSignes: [15, 18, 23, 21, 29, 27, 32, 30, 36, 34, 41, 39, 44],
  agents: [21, 24, 22, 27, 25, 29, 26, 32, 30, 36, 33, 38, 35],
};

function formatCurrency(value: number): string {
  return `${value.toLocaleString("fr-FR")} €`;
}

function mapStatsToCards(
  stats: ApiStats,
  newLead: ApiNewLeadsCountResponse,
  commerciauxCount: number,
): StatCardProps[] {
  return [
    {
      title: "C.A potentiel",
      value: formatCurrency(stats.chiffreAffaires.currentValue),
      change: "+" + String(stats.chiffreAffaires.evolutionPercentage) + " %",
      icon: Banknote,
      tone: "violet",
      points: stats.chiffreAffaires.chartPoints,
    },
    {
      title: "Total devis",
      value: String(stats.totalDevis.currentValue),
      change: "+" + String(stats.totalDevis.evolutionPercentage) + " %",
      icon: FileText,
      tone: "green",
      points: stats.totalDevis.chartPoints,
    },
    {
      title: "Taux d'engagement",
      value: `${stats.tauxEngagement.currentValue} %`,
      change: "+" + String(stats.tauxEngagement.evolutionPercentage) + " %",
      icon: Percent,
      tone: "orange",
      points: stats.tauxEngagement.chartPoints,
    },
    {
      title: "Nouveaux leads",
      value: String(newLead.data.total),
      change: "+" + String(newLead.data.evolutionPercentage) + " %",
      icon: Magnet,
      tone: "blue",
      points: points.nouveauxLeads,
    },
    {
      title: "Devis envoyés",
      value: String(stats.devisEnvoyes.currentValue),
      change: "+" + String(stats.devisEnvoyes.evolutionPercentage) + " %",
      icon: Send,
      tone: "cyan",
      points: stats.devisEnvoyes.chartPoints,
    },
    {
      title: "Devis signés",
      value: String(stats.devisAcceptes.currentValue),
      change: "+" + String(stats.devisAcceptes.evolutionPercentage) + " %",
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
      points: points.agents,
    },
  ];
}

export async function getStats(): Promise<StatCardProps[]> {
  // On utilise Promise.all avec apiClient pour paralléliser les requêtes
  // L'URL de base étant configurée dans apiClient, on utilise des routes relatives
  const [devisRes, newLeadsRes, commerciauxRes] = await Promise.all([
    apiClient.get<ApiStatsResponse>("/api/devis"),
    apiClient.get<ApiNewLeadsCountResponse>("/api/leadscvqualifier/new/count"),
    apiClient.get<ApiCommerciauxCountResponse>("/api/utilisateurs/count"),
  ]);

  // Axios stocke le corps de la réponse dans la propriété .data
  const devisResult = devisRes.data;
  const newLeadsResult = newLeadsRes.data;
  const commerciauxCount = commerciauxRes.data;

  if (!devisResult.success || !newLeadsResult.success) {
    throw new Error("La récupération des statistiques a échoué");
  }

  return mapStatsToCards(
    devisResult.data.stats,
    newLeadsResult,
    commerciauxCount.data ?? 0,
  );
}