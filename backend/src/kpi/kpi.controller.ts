import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Query,
  UseGuards,
} from '@nestjs/common';
import { KpiService } from './kpi.service';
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
  async getDashboardKpi(@Query() query: GetKpiQueryDto) {
    try {
      const data = await this.kpiService.getDashboardKpi(query.projectId);
      return { success: true, data };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      throw new HttpException(
        { success: false, error: message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
