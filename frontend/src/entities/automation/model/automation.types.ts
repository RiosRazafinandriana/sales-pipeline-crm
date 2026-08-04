export type RangeValue = "today" | "this_week" | "7_days" | "30_days";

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

/* -------------------------------------------------------------------------- */
/* Vue « journée » du portail client (GET /api/automations)                    */
/* -------------------------------------------------------------------------- */

export type AutomationStatus = "active" | "paused";

/** Identité d'un scénario Make, sans aucun chiffre. */
export type AutomationIdentity = {
  /** `scenario_id` Make, utilisé tel quel dans l'URL de détail. */
  scenarioId: string;
  name: string;
  description: string | null;
  status: AutomationStatus;
};

export type AutomationListResponse = {
  /** Fuseau dans lequel les journées et les tranches sont exprimées. */
  timeZone: string;
  /** Journée la plus récente consultable. Aucune journée future n'existe. */
  latestDay: string;
  /** Journée la plus ancienne consultable. */
  earliestDay: string;
  automations: AutomationIdentity[];
};

/**
 * Tranche de deux heures. `startHour` suffit à la situer : la grille est fixe,
 * douze tranches de minuit à minuit. Le libellé se calcule à l'affichage, un
 * libellé transporté divergerait du calcul au premier changement d'heure.
 */
export type AutomationSlot = {
  startHour: number;
  executions: number;
  succeeded: number;
  /**
   * Exécutions issues d'un rattrapage : une file vidée d'un coup après une
   * reprise du scénario. Elles comptent dans `executions`, mais n'ont pas eu
   * lieu à l'heure où elles apparaissent, le log portant l'instant du
   * traitement et non celui de l'arrivée du lead.
   */
  catchUp: number;
};

/** Des nombres, jamais des chaînes : le formatage français relève de l'affichage. */
export type AutomationDayTotals = {
  executions: number;
  succeeded: number;
  failed: number;
  /** Pourcentage 0-100, une décimale. Vaut 0 sur une journée vide. */
  successRate: number;
  averageDurationMs: number;
  averageOperations: number;
  /** Non nul, la répartition horaire reflète une reprise et non l'activité réelle. */
  catchUpExecutions: number;
};

export type AutomationDayResponse = AutomationIdentity & {
  day: { date: string; timeZone: string };
  totals: AutomationDayTotals;
  /** Douze tranches ordonnées de 00h à 22h, tranches vides comprises. */
  slots: AutomationSlot[];
  lastEntryAt: string | null;
};
