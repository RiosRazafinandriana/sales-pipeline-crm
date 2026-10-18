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
  quotePerformance: {
    monthly: Array<{
      month: string;
      sentCount: number;
      sentAmount: number;
      signedCount: number;
      signedAmount: number;
    }>;
    conversion: {
      currentRate: number | null;
      previousRate: number | null;
      evolutionPercentage: number | null;
      signedCount: number;
      sentCount: number;
    };
    pending: {
      count: number;
      amount: number;
      oldestSentAt: string | null;
    };
  };
};
