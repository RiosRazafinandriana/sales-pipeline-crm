import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DevisService } from './devis.service';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { GetPipelineQueryDto } from './dto/get-pipeline-query.dto';

@Controller('api/devis')
@Roles('client')
@UseGuards(RolesGuard)
export class DevisController {
  constructor(private readonly devisService: DevisService) {}

  @Get()
  async getDashboard() {
    const data = await this.devisService.getDevisDashboard();
    return { success: true, data };
  }

  @Get('/pipeline')
  async getPipeline(@Query() query: GetPipelineQueryDto) {
    const data = await this.devisService.getPipeline(query.projectId);
    return { success: true, data };
  }

  @Get('/stats')
  async getStatsParStatut() {
    const data = await this.devisService.getStatsParStatus();
    return { success: true, data };
  }
}
