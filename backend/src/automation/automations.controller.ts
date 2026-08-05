import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';

import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';

import { AutomationDayService } from './automation-day.service';
import {
  GetAutomationDayQueryDto,
  GetAutomationsQueryDto,
} from './dto/automation-day.dto';

/**
 * Vue « automatisations » du portail client : l'identité des scénarios et
 * l'activité d'une journée donnée.
 *
 * Distinct de `AutomationLogsController` (`api/automation-metrics`), qui sert
 * les séries multi-jours du dashboard. Ici `projectId` est obligatoire et
 * l'accès au projet est vérifié, là il est optionnel.
 */
@UseGuards(RolesGuard)
@Roles('client')
@Controller('api/automations')
export class AutomationsController {
  constructor(private readonly automationDayService: AutomationDayService) {}

  @Get()
  async getAutomations(
    @Query() query: GetAutomationsQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.automationDayService.getAutomations(
      query.projectId,
      user,
    );

    return { success: true, data };
  }

  @Get(':scenarioId/day')
  async getAutomationDay(
    @Param('scenarioId') scenarioId: string,
    @Query() query: GetAutomationDayQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.automationDayService.getDay(
      query.projectId,
      scenarioId,
      query.date,
      user,
    );

    return { success: true, data };
  }
}
