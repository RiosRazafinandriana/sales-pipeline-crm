import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { DevisService } from './devis.service';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';

@Controller('api/devis')
@Roles('client')
@UseGuards(RolesGuard)
export class DevisController {
  constructor(private readonly devisService: DevisService) {}

  @Get()
  async getDashboard() {
    try {
      const data = await this.devisService.getDevisDashboard();
      return { success: true, data };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      throw new HttpException(
        { success: false, error: message },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('/stats')
  async getStatsParStatut() {
    try {
      const data = await this.devisService.getStatsParStatus();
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
