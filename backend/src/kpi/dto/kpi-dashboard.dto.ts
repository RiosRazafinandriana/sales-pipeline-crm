// Forme d'une carte KPI, alignée sur le type `StatMetric` attendu par le
// frontend (currentValue affiché, evolution + sparkline sur 12 mois).
export interface StatMetric {
  currentValue: number;
  evolutionPercentage: number;
  chartPoints: number[];
}

export interface KpiStats {
  chiffreAffaires: StatMetric;
  totalDevis: StatMetric;
  devisEnvoyes: StatMetric;
  devisAcceptes: StatMetric;
  tauxEngagement: StatMetric;
  devisRefuses: StatMetric;
}

export interface NewLeadStat {
  total: number;
  evolutionPercentage: number;
  chartPoints: number[];
}

// Réponse complète permettant au frontend de construire toutes les cards
// du dashboard en un seul appel API.
export interface KpiDashboardDto {
  stats: KpiStats;
  newLead: NewLeadStat;
  commerciauxCount: number;
}
