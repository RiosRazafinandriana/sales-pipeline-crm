import { Injectable, NotFoundException } from '@nestjs/common';

import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { ProjectsService } from 'src/projects/projects.service';
import {
  PROJECT_TIME_ZONE,
  projectDayBounds,
  projectHourOf,
  shiftDay,
  todayIn,
} from 'src/common/utils/project-day.helper';

import {
  AutomationLogsRepository,
  type AutomationLogRow,
  type AutomationRecord,
} from './automation-logs.repository';
import type {
  AutomationDayDto,
  AutomationDayTotalsDto,
  AutomationIdentityDto,
  AutomationListDto,
  AutomationSlotDto,
} from './dto/automation-day.dto';

/**
 * Découpage horaire de la vue journée : douze tranches de deux heures, de
 * minuit à minuit. Grille fixe et non calée sur les données : un axe qui suivrait
 * les arrivées se déplacerait à chaque nouvelle exécution, rendant deux
 * consultations successives incomparables.
 */
const SLOT_HOURS = 2;
const SLOT_COUNT = 24 / SLOT_HOURS;

/**
 * Code d'échec Make. Même convention que `AutomationLogsService`, pour que la
 * page de détail et le dashboard ne racontent pas deux histoires différentes.
 */
const FAILED_STATUS_CODE = 3;

/** Profondeur d'historique consultable, en journées. */
const HISTORY_DAYS = 30;

/**
 * Écart en deçà duquel deux exécutions consécutives sont tenues pour un
 * rattrapage, et non pour deux arrivées distinctes.
 *
 * Les scénarios traitent un bundle par exécution et comportent une temporisation
 * de cinq secondes : deux leads réellement entrés à la suite ne peuvent donc pas
 * produire deux exécutions séparées par moins d'une seconde. Un tel
 * enchaînement est le signe d'une file vidée d'un coup après une reprise du
 * scénario, observé le 1er juillet 2026 avec douze exécutions en 1,5 seconde.
 *
 * Ces exécutions sont comptées, jamais écartées : le lead existe. Mais elles
 * sont signalées, faute de quoi la tranche horaire dans laquelle elles tombent
 * se lirait comme un pic d'activité qui n'a pas eu lieu.
 */
const CATCH_UP_MAX_GAP_MS = 1_000;

/**
 * Marque chaque exécution appartenant à une rafale de rattrapage.
 *
 * Une rafale, c'est au moins deux exécutions enchaînées sous le seuil : la
 * PREMIÈRE en fait partie aussi, elle ouvre le vidage de file. Pure et exportée
 * pour être testée directement.
 */
export function flagCatchUpExecutions(logs: AutomationLogRow[]): boolean[] {
  const flags = logs.map(() => false);

  for (let index = 1; index < logs.length; index += 1) {
    const gap =
      Date.parse(logs[index].timestamp_utc) -
      Date.parse(logs[index - 1].timestamp_utc);

    if (gap < CATCH_UP_MAX_GAP_MS) {
      flags[index] = true;
      flags[index - 1] = true;
    }
  }

  return flags;
}

@Injectable()
export class AutomationDayService {
  constructor(
    private readonly repository: AutomationLogsRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async getAutomations(
    projectId: string,
    user: AuthenticatedUser,
  ): Promise<AutomationListDto> {
    // `projectId` vient de la query : sans ce contrôle, n'importe quel client
    // authentifié listerait les automatisations d'un projet qui n'est pas le sien.
    await this.projectsService.requireAccessibleProject(user.id, projectId);

    const records = await this.repository.getAutomationsForProject(projectId);
    const latestDay = todayIn(PROJECT_TIME_ZONE);

    return {
      timeZone: PROJECT_TIME_ZONE,
      latestDay,
      earliestDay: shiftDay(latestDay, -(HISTORY_DAYS - 1)),
      automations: records.map((record) => this.toIdentity(record)),
    };
  }

  async getDay(
    projectId: string,
    scenarioId: string,
    date: string | undefined,
    user: AuthenticatedUser,
  ): Promise<AutomationDayDto> {
    await this.projectsService.requireAccessibleProject(user.id, projectId);

    // La double contrainte scénario + projet est la garde d'isolation :
    // `automation_logs` ne porte pas de `project_id`, seul ce filtre empêche de
    // lire les logs du scénario d'un autre client en devinant son identifiant.
    const automation = await this.repository.getAutomationByScenarioId(
      scenarioId,
      projectId,
    );

    if (!automation) {
      throw new NotFoundException(
        `L'automatisation "${scenarioId}" est introuvable pour ce projet.`,
      );
    }

    const day = date ?? todayIn(PROJECT_TIME_ZONE);
    const { startUtc, endUtc } = projectDayBounds(day, PROJECT_TIME_ZONE);

    const logs = await this.repository.getLogsForScenarioBetween(
      scenarioId,
      startUtc,
      endUtc,
    );

    // Le marquage se fait sur la journée entière et non tranche par tranche :
    // une rafale qui chevauche minuit ou une frontière de tranche reste une
    // seule rafale.
    const catchUp = flagCatchUpExecutions(logs);

    return {
      ...this.toIdentity(automation),
      day: { date: day, timeZone: PROJECT_TIME_ZONE },
      totals: this.computeTotals(logs, catchUp),
      slots: this.computeSlots(logs, catchUp),
      // Les logs sont triés par date croissante par le repository.
      lastEntryAt: logs.at(-1)?.timestamp_utc ?? null,
    };
  }

  private toIdentity(record: AutomationRecord): AutomationIdentityDto {
    return {
      scenarioId: String(record.scenario_id),
      name: record.name,
      description: record.description,
      status: record.is_active ? 'active' : 'paused',
    };
  }

  private computeTotals(
    logs: AutomationLogRow[],
    catchUp: boolean[],
  ): AutomationDayTotalsDto {
    const executions = logs.length;

    if (executions === 0) {
      return {
        executions: 0,
        succeeded: 0,
        failed: 0,
        successRate: 0,
        averageDurationMs: 0,
        averageOperations: 0,
        catchUpExecutions: 0,
      };
    }

    let failed = 0;
    let totalDuration = 0;
    let totalOperations = 0;

    for (const log of logs) {
      if (log.status_code === FAILED_STATUS_CODE) failed += 1;
      totalDuration += log.duration_ms ?? 0;
      totalOperations += log.operations_consumed ?? 0;
    }

    const succeeded = executions - failed;

    return {
      executions,
      succeeded,
      failed,
      successRate: Number(((succeeded / executions) * 100).toFixed(1)),
      averageDurationMs: Math.round(totalDuration / executions),
      averageOperations: Math.round(totalOperations / executions),
      catchUpExecutions: catchUp.filter(Boolean).length,
    };
  }

  /**
   * Répartit les exécutions sur les douze tranches. Les tranches vides sont
   * renvoyées à zéro : l'axe doit exister en entier dès le début de la journée,
   * sinon la frise se redessinerait à chaque heure qui passe.
   */
  private computeSlots(
    logs: AutomationLogRow[],
    catchUp: boolean[],
  ): AutomationSlotDto[] {
    const slots: AutomationSlotDto[] = Array.from(
      { length: SLOT_COUNT },
      (_, index) => ({
        startHour: index * SLOT_HOURS,
        executions: 0,
        succeeded: 0,
        catchUp: 0,
      }),
    );

    logs.forEach((log, index) => {
      // L'heure est lue dans le fuseau du projet, pas en UTC : une exécution de
      // 23h30 à Paris appartient à la tranche 22h-00h de la journée en cours,
      // alors qu'elle est déjà le lendemain en UTC.
      const hour = projectHourOf(log.timestamp_utc, PROJECT_TIME_ZONE);
      const slot = slots[Math.floor(hour / SLOT_HOURS)];

      slot.executions += 1;
      if (log.status_code !== FAILED_STATUS_CODE) slot.succeeded += 1;
      if (catchUp[index]) slot.catchUp += 1;
    });

    return slots;
  }
}
