import {
  Controller,
  Get,
  Query,
  BadRequestException,
  Post,
} from '@nestjs/common';
import {
  AutomationLogsService,
  TimeSeriesGraphData,
} from './automation-logs.service';

const ALLOWED_RANGES = ['today', 'this_week', '7_days', '30_days'];

@Controller('api/automation-metrics')
export class AutomationLogsController {
  constructor(private readonly metricsService: AutomationLogsService) {}

  /**
   * Données prêtes pour le graph en courbe :
   * { labels: ['2026-06-24', ...], series: [{ scenarioName, data: [...] }, ...] }
   * X = date, Y = nombre d'exécutions, une série par automatisation.
   */
  @Get()
  async getTimeSeries(
    @Query('range') range: string,
    @Query('projectId') projectId?: string,
  ): Promise<TimeSeriesGraphData> {
    const selectedRange = this.resolveRange(range);

    return this.metricsService.getTimeSeriesMetrics(selectedRange, projectId);
  }

  /**
   * Totaux agrégés par automatisation sur la période (pas de découpage par jour).
   * Utile pour des cartes de synthèse à côté du graph.
   */
  @Get('summary')
  async getSummary(
    @Query('range') range: string,
    @Query('projectId') projectId?: string,
  ) {
    const selectedRange = this.resolveRange(range);

    return this.metricsService.getSummaryMetrics(selectedRange, projectId);
  }

  @Post('sync')
  async syncLogsManually() {
    await this.metricsService.syncMakeLogsManually();

    return {
      success: true,
      message: 'Synchronisation des logs lancée manuellement.',
    };
  }

  private resolveRange(range: string): string {
    const selectedRange = range || '7_days';

    if (!ALLOWED_RANGES.includes(selectedRange)) {
      throw new BadRequestException(
        `Filtre 'range' invalide. Choisissez parmi : ${ALLOWED_RANGES.join(', ')}`,
      );
    }

    return selectedRange;
  }
}
