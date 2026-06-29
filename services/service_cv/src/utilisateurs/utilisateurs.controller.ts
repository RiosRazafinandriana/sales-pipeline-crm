import { Controller, Get, HttpException, HttpStatus, UseGuards } from '@nestjs/common';
import { UtilisateursService } from './utilisateurs.service';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';

@Controller('api/utilisateurs')
@Roles('client')
@UseGuards(RolesGuard)
export class UtilisateursController {
  constructor(private readonly utilisateursService: UtilisateursService) {}

  @Get('count')
  async getCommercialCount() {
    try {
      const data = await this.utilisateursService.getComCount();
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
