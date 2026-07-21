export type RangeValue = "today" | "this_week" | "7_days";

export type AutomationSeries = {
  scenarioName: string;
  data: number[];
};

export type AutomationMetricsResponse = {
  labels: string[];
  series: AutomationSeries[];
};

export type AutomationSummaryMetric = {
  scenarioName: string;
  totalExecutions: number;
  failedExecutions: number;
  successExecutions: number;
  totalOperations: number;
  averageDurationMs: number;
};

export type AutomationSummaryResponse = AutomationSummaryMetric[];
