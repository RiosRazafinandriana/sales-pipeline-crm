import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { KpiService } from './kpi.service';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { GetKpiQueryDto } from './dto/get-kpi-query.dto';

@UseGuards(RolesGuard)
@Roles('client')
@Controller('api/kpi')
export class KpiController {
  constructor(private readonly kpiService: KpiService) {}

  // Toutes les données des cards KPI du dashboard en un seul appel.
  @Get('dashboard')
  async getDashboardKpi(
    @Query() query: GetKpiQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.kpiService.getDashboardKpi(query.projectId, user);
    return { success: true, data };
  }
}
