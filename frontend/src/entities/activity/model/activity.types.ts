export type StatMetric = {
  currentValue: number;
  evolutionPercentage: number;
  chartPoints: number[];
};

export type ApiStats = {
  chiffreAffaires: StatMetric;
  totalDevis: StatMetric;
  devisEnvoyes: StatMetric;
  devisAcceptes: StatMetric;
  tauxEngagement: StatMetric;
  devisRefuses: StatMetric;
};

export type DashboardStats = {
  stats: ApiStats;
  newLead: {
    total: number;
    evolutionPercentage: number;
    chartPoints: number[];
  };
  commerciauxCount: number;
};
