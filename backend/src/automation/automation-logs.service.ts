import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import axios from 'axios';
import { AutomationLogsRepository } from './automation-logs.repository';

interface MakeScenario {
  id: number;
  name: string;
}

interface MakeScenariosResponse {
  scenarios?: MakeScenario[];
}

/**
 * Entrée du journal Make. `id` et `status` sont déclarés optionnels parce
 * qu'ils le sont réellement : l'endpoint mélange les exécutions avec les
 * événements de cycle de vie du scénario, qui n'en portent pas.
 */
interface MakeScenarioLog {
  imtId: string;
  id?: string;
  eventType?: string;
  type?: string;
  status?: number;
  timestamp: string | number | Date;
  duration?: number;
  operations?: number;
  transfer?: number;
  error?: unknown;
}

interface MakeScenarioLogsResponse {
  scenarioLogs?: MakeScenarioLog[];
}

interface AutomationLogToSave {
  imt_id: string;
  execution_id: string;
  scenario_id: number;
  scenario_name: string;
  event_type: string | undefined;
  status_code: number;
  timestamp_utc: string;
  duration_ms: number;
  operations_consumed: number;
  transfer_bytes: number;
  error_details: string | null;
}

interface RawAutomationLog {
  scenario_name: string;
  operations_consumed: number | null;
  duration_ms: number | null;
  status_code: number | null;
  timestamp_utc: string;
}

/**
 * Convertit les entrées Make d'un scénario en lignes de `automation_logs`.
 *
 * L'endpoint `/logs` mélange deux natures d'entrées : les EXÉCUTIONS
 * (`type: auto`, porteuses d'un `id`, d'un statut et d'une durée) et les
 * ÉVÉNEMENTS DE CYCLE DE VIE du scénario (`start`, `modify`, `warning`), dont
 * certains n'ont aucun `id`.
 *
 * Seules les exécutions sont conservées, pour deux raisons :
 *
 * 1. `execution_id` est NOT NULL. Comme l'insertion se fait en un seul lot,
 *    une unique entrée sans `id` faisait rejeter tout le lot par Postgres, et
 *    donc perdre l'intégralité des exécutions du scénario, à chaque passage du
 *    cron. Douze des vingt-quatre scénarios actifs étaient dans ce cas.
 * 2. Ces entrées n'ont pas de statut. Insérées, elles seraient arrivées avec
 *    `status_code` à NULL et auraient été comptées comme des exécutions
 *    réussies, alors qu'un démarrage de scénario n'est pas un traitement.
 *
 * Fonction pure, exportée pour être testée directement.
 */
export function buildLogRows(
  scenario: MakeScenario,
  logs: MakeScenarioLog[],
): AutomationLogToSave[] {
  return logs
    .filter(
      (log): log is MakeScenarioLog & { id: string; status: number } =>
        Boolean(log.imtId) && Boolean(log.id) && typeof log.status === 'number',
    )
    .map((log) => ({
      imt_id: log.imtId,
      execution_id: log.id,
      scenario_id: scenario.id,
      scenario_name: scenario.name,
      event_type: log.eventType ?? log.type,
      status_code: log.status,
      timestamp_utc: new Date(log.timestamp).toISOString(),
      duration_ms: log.duration ?? 0,
      operations_consumed: log.operations ?? 0,
      transfer_bytes: log.transfer ?? 0,
      error_details: log.error ? JSON.stringify(log.error) : null,
    }));
}

interface ScenarioMetrics {
  scenarioName: string;
  totalExecutions: number;
  failedExecutions: number;
  successExecutions: number;
  totalOperations: number;
  totalDuration: number;
}

export interface TimeSeriesGraphData {
  labels: string[];
  series: {
    scenarioName: string;
    data: number[];
  }[];
}

@Injectable()
export class AutomationLogsService {
  private readonly logger = new Logger(AutomationLogsService.name);

  private readonly makeApiBaseUrl = 'https://eu1.make.com/api/v2';
  private readonly makeApiToken = process.env.MAKE_API_TOKEN;
  private readonly makeOrganizationId = process.env.MAKE_ORGANIZATION_ID;

  constructor(
    private readonly logsRepository: AutomationLogsRepository,
    private readonly httpService: HttpService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async handleLogsPolling(): Promise<void> {
    await this.syncMakeLogs(2);
  }

  async syncMakeLogsManually(): Promise<void> {
    await this.syncMakeLogs(2);
  }

  private async syncMakeLogs(lookbackHours: number): Promise<void> {
    this.logger.log('Démarrage du polling des logs Make vers Supabase...');

    if (!this.makeApiToken) {
      this.logger.error('MAKE_API_TOKEN est manquant dans le fichier .env');
      return;
    }

    if (!this.makeOrganizationId) {
      this.logger.error(
        'MAKE_ORGANIZATION_ID est manquant dans le fichier .env',
      );
      return;
    }

    const headers = {
      Authorization: `Token ${this.makeApiToken}`,
    };

    try {
      const scenarios = await this.fetchActiveScenarios();

      this.logger.log(`${scenarios.length} scénarios actifs trouvés.`);

      // const executionFrom = new Date(
      //   Date.now() - lookbackHours * 60 * 60 * 1000,
      // ).getTime();
      const executionFrom = new Date();
      executionFrom.setMonth(executionFrom.getMonth() - 2);

      const executionFromTimestamp = executionFrom.getTime();
      for (const scenario of scenarios) {
        this.logger.debug(
          `Synchronisation du scénario "${scenario.name}" depuis ${new Date(
            executionFromTimestamp,
          ).toISOString()}`,
        );

        await this.syncScenarioLogs(scenario, executionFromTimestamp, headers);
      }
    } catch (error: unknown) {
      this.logAxiosOrUnknownError('Erreur globale Polling Make', error);
    }
  }

  /**
   * Liste des scénarios actifs côté Make. Utilisée à la fois par le polling
   * (syncMakeLogs) et par le graph, pour que toutes les automatisations
   * actives apparaissent même sans exécution sur la période demandée.
   */
  private async fetchActiveScenarios(): Promise<MakeScenario[]> {
    if (!this.makeApiToken || !this.makeOrganizationId) {
      this.logger.warn(
        'Impossible de récupérer les scénarios actifs : MAKE_API_TOKEN ou MAKE_ORGANIZATION_ID manquant.',
      );
      return [];
    }

    try {
      const scenariosResponse = await firstValueFrom(
        this.httpService.get<MakeScenariosResponse>(
          `${this.makeApiBaseUrl}/scenarios`,
          {
            headers: { Authorization: `Token ${this.makeApiToken}` },
            params: {
              organizationId: this.makeOrganizationId,
              isActive: true,
            },
          },
        ),
      );

      return scenariosResponse.data.scenarios ?? [];
    } catch (error: unknown) {
      this.logAxiosOrUnknownError(
        'Erreur récupération des scénarios actifs',
        error,
      );
      return [];
    }
  }

  private async syncScenarioLogs(
    scenario: MakeScenario,
    executionFrom: number,
    headers: { Authorization: string },
  ): Promise<void> {
    try {
      const logsResponse = await firstValueFrom(
        this.httpService.get<MakeScenarioLogsResponse>(
          `${this.makeApiBaseUrl}/scenarios/${scenario.id}/logs`,
          {
            headers,
            params: {
              from: executionFrom,
            },
          },
        ),
      );

      const logs = logsResponse.data.scenarioLogs ?? [];

      if (logs.length === 0) {
        this.logger.log(`Aucun log récent pour "${scenario.name}".`);
        return;
      }

      const logsToSave = buildLogRows(scenario, logs);

      if (logsToSave.length === 0) {
        this.logger.warn(
          `Logs ignorés pour "${scenario.name}" : aucun imtId valide trouvé.`,
        );
        return;
      }

      await this.logsRepository.upsertLogs(logsToSave);

      this.logger.log(
        `Logs synchronisés : "${scenario.name}" (${logsToSave.length} entrées).`,
      );
    } catch (error: unknown) {
      this.logAxiosOrUnknownError(`Erreur scénario ID ${scenario.id}`, error);
    }
  }

  /**
   * Données prêtes pour le graph en courbe :
   * - labels : une date par jour couvrant toute la période demandée
   * - series : une entrée par automatisation, avec un point par jour
   *   (0 si aucune exécution ce jour-là, pour garder des courbes continues)
   */
  async getTimeSeriesMetrics(
    range: string,
    projectId?: string,
  ): Promise<TimeSeriesGraphData> {
    const { startDate, endDate } = this.getDateRange(range);

    // Si un projectId est fourni, récupérer les scénarios depuis la table make_automations
    const scenariosPromise = projectId
      ? this.logsRepository.getScenariosForProject(projectId)
      : this.fetchActiveScenarios();

    const rawLogsPromise = this.logsRepository.getRawLogsByRange(
      startDate.toISOString(),
      endDate.toISOString(),
      projectId,
    ) as Promise<RawAutomationLog[]>;

    const [rawLogs, activeScenarios] = await Promise.all([
      rawLogsPromise,
      scenariosPromise,
    ]);

    const dateLabels = this.buildDateLabels(startDate, endDate);

    // dailyCounts[date][scenarioName] = nombre d'exécutions ce jour-là
    const dailyCounts = new Map<string, Map<string, number>>();

    // On part des scénarios actifs (même sans exécution sur la période)
    // et on ajoute ceux trouvés dans les logs (scénario désactivé depuis
    // mais qui a encore des données sur la période demandée).
    const scenarioNames = new Set<string>(
      activeScenarios.map((scenario: any) => scenario.name),
    );

    for (const log of rawLogs) {
      if (!log.timestamp_utc) {
        continue;
      }

      const day = log.timestamp_utc.slice(0, 10); // YYYY-MM-DD
      const name = log.scenario_name;

      scenarioNames.add(name);

      if (!dailyCounts.has(day)) {
        dailyCounts.set(day, new Map());
      }

      const dayStats = dailyCounts.get(day);
      if (!dayStats) {
        continue;
      }

      dayStats.set(name, (dayStats.get(name) ?? 0) + 1);
    }

    const series = Array.from(scenarioNames)
      .sort((a, b) => a.localeCompare(b))
      .map((scenarioName) => ({
        scenarioName,
        data: dateLabels.map(
          (day) => dailyCounts.get(day)?.get(scenarioName) ?? 0,
        ),
      }));

    return {
      labels: dateLabels,
      series,
    };
  }

  /**
   * Totaux agrégés sur toute la période, par automatisation
   * (utile pour des cartes de synthèse, pas pour le graph en courbe).
   */
  async getSummaryMetrics(range: string, projectId?: string) {
    const { startDate, endDate } = this.getDateRange(range);

    const rawLogs = (await this.logsRepository.getRawLogsByRange(
      startDate.toISOString(),
      endDate.toISOString(),
      projectId,
    )) as RawAutomationLog[];

    const metricsMap = new Map<string, ScenarioMetrics>();

    for (const log of rawLogs) {
      const name = log.scenario_name;

      if (!metricsMap.has(name)) {
        metricsMap.set(name, {
          scenarioName: name,
          totalExecutions: 0,
          failedExecutions: 0,
          successExecutions: 0,
          totalOperations: 0,
          totalDuration: 0,
        });
      }

      const stats = metricsMap.get(name);

      if (!stats) {
        continue;
      }

      stats.totalExecutions += 1;
      stats.totalOperations += log.operations_consumed ?? 0;
      stats.totalDuration += log.duration_ms ?? 0;

      if (log.status_code === 3) {
        stats.failedExecutions += 1;
      } else {
        stats.successExecutions += 1;
      }
    }

    return Array.from(metricsMap.values()).map((stats) => ({
      scenarioName: stats.scenarioName,
      totalExecutions: stats.totalExecutions,
      failedExecutions: stats.failedExecutions,
      successExecutions: stats.successExecutions,
      totalOperations: stats.totalOperations,
      averageDurationMs:
        stats.totalExecutions > 0
          ? Math.round(stats.totalDuration / stats.totalExecutions)
          : 0,
    }));
  }

  /**
   * Toutes les bornes sont calculées en UTC : timestamp_utc est stocké en
   * UTC dans Supabase, donc mélanger un minuit "local" (setHours) avec une
   * comparaison UTC décale la fenêtre "today" et fausse le résultat.
   */
  private getDateRange(range: string): { startDate: Date; endDate: Date } {
    const now = new Date();
    const endDate = now;
    const todayUtc = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );

    let startDate: Date;

    switch (range) {
      case 'today':
        startDate = new Date(todayUtc);
        break;

      case 'this_week': {
        const day = now.getUTCDay();
        const diff = now.getUTCDate() - day + (day === 0 ? -6 : 1);
        startDate = new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), diff),
        );
        break;
      }

      case '7_days':
        startDate = new Date(todayUtc - 7 * 24 * 60 * 60 * 1000);
        break;

      case '30_days':
      default:
        startDate = new Date(todayUtc - 30 * 24 * 60 * 60 * 1000);
        break;
    }

    return { startDate, endDate };
  }

  /**
   * Construit la liste des dates (YYYY-MM-DD) couvrant startDate -> endDate
   * incluses, pour que chaque série ait un point par jour, même à 0.
   */
  private buildDateLabels(startDate: Date, endDate: Date): string[] {
    const labels: string[] = [];
    const cursor = new Date(
      Date.UTC(
        startDate.getUTCFullYear(),
        startDate.getUTCMonth(),
        startDate.getUTCDate(),
      ),
    );

    const end = new Date(
      Date.UTC(
        endDate.getUTCFullYear(),
        endDate.getUTCMonth(),
        endDate.getUTCDate(),
      ),
    );

    while (cursor <= end) {
      labels.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return labels;
  }

  private logAxiosOrUnknownError(context: string, error: unknown): void {
    if (axios.isAxiosError(error)) {
      this.logger.error(
        `${context}: ${error.response?.status ?? 'NO_STATUS'} - ${JSON.stringify(
          error.response?.data ?? error.message,
        )}`,
      );
      return;
    }

    if (error instanceof Error) {
      this.logger.error(`${context}: ${error.message}`);
      return;
    }

    this.logger.error(`${context}: erreur inconnue`);
  }
}
