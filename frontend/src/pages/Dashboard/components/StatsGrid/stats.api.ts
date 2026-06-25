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

type ApiStats = {
  devisTotal: number;
  devisEnvoyes: number;
  devisAcceptes: number;
  totalCaPotentiel: number;
  tauxEngagement: string;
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
  };
};

type ApiCommerciauxCountResponse = {
  success: boolean;
  data: number;
};

const DEFAULT_CHANGE = "+ 0 %";

const points = {
  caPotentiel: [24, 29, 22, 34, 26, 21, 28, 25, 31, 35, 27, 23, 29],
  totalDevis: [18, 24, 22, 31, 25, 34, 29, 36, 33, 39, 35, 41, 37],
  engagement: [31, 25, 29, 20, 38, 28, 24, 37, 27, 34, 41, 35, 39],
  nouveauxLeads: [17, 21, 20, 28, 25, 31, 29, 36, 34, 39, 35, 43, 40],
  devisEnvoyes: [20, 25, 24, 31, 29, 35, 33, 38, 32, 41, 37, 43, 39],
  devisSignes: [15, 18, 23, 21, 29, 27, 32, 30, 36, 34, 41, 39, 44],
  agents: [21, 24, 22, 27, 25, 29, 26, 32, 30, 36, 33, 38, 35],
};

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status}`);
  }

  return response.json();
}

function formatCurrency(value: number): string {
  return `${value.toLocaleString("fr-FR")} €`;
}

function mapStatsToCards(
  stats: ApiStats,
  newLeadsCount: number,
  commerciauxCount : number

): StatCardProps[] {
  return [
    {
      title: "Chiffre d'affaires potentiel",
      value: formatCurrency(stats.totalCaPotentiel),
      change: DEFAULT_CHANGE,
      icon: Banknote,
      tone: "violet",
      points: points.caPotentiel,
    },
    {
      title: "Total devis",
      value: String(stats.devisTotal),
      change: DEFAULT_CHANGE,
      icon: FileText,
      tone: "green",
      points: points.totalDevis,
    },
    {
      title: "Taux d'engagement",
      value: `${stats.tauxEngagement} %`,
      change: DEFAULT_CHANGE,
      icon: Percent,
      tone: "orange",
      points: points.engagement,
    },
    {
      title: "Nouveaux leads",
      value: String(newLeadsCount),
      change: DEFAULT_CHANGE,
      icon: Magnet,
      tone: "blue",
      points: points.nouveauxLeads,
    },
    {
      title: "Devis envoyés",
      value: String(stats.devisEnvoyes),
      change: DEFAULT_CHANGE,
      icon: Send,
      tone: "cyan",
      points: points.devisEnvoyes,
    },
    {
      title: "Devis signés",
      value: String(stats.devisAcceptes),
      change: DEFAULT_CHANGE,
      icon: FileCheck,
      tone: "emerald",
      points: points.devisSignes,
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
  const apiUrl = import.meta.env.VITE_API_URL;

  const [devisResult, newLeadsResult,commerciauxCount] = await Promise.all([
    fetchJson<ApiStatsResponse>(`${apiUrl}/api/devis`),
    fetchJson<ApiNewLeadsCountResponse>(
      `${apiUrl}/api/leadscvqualifier/new/count`,
    ),
    fetchJson<ApiCommerciauxCountResponse>(
      `${apiUrl}/api/utilisateurs/count`,
    ),
  ]);

  if (!devisResult.success || !newLeadsResult.success) {
    throw new Error("La récupération des statistiques a échoué");
  }

  return mapStatsToCards(
    devisResult.data.stats,
    newLeadsResult.data.total ?? 0,
    commerciauxCount.data ?? 0
  );
}
