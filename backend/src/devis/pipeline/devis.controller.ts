import {
  Controller,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DevisService } from './devis.service';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import { GetPipelineQueryDto } from './dto/get-pipeline-query.dto';

@Controller('api/devis')
@Roles('client')
@UseGuards(RolesGuard)
export class DevisController {
  constructor(private readonly devisService: DevisService) {}

  @Get('/pipeline')
  async getPipeline(
    @Query() query: GetPipelineQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.devisService.getPipeline(query.projectId, user);
    return { success: true, data };
  }
}
