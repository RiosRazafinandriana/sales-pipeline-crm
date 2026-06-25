import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { UtilisateursService } from './utilisateurs.service';

@Controller('api/utilisateurs')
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
