import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { InteractionsService } from './interactions.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { InteractionBodyValidationPipe } from './pipes/interaction-body-validation.pipe';
import type { CreateInteractionDto } from './dto';

@UseGuards(RolesGuard)
@Roles('commercial')
@Controller('api/commercial/interactions')
export class InteractionsController {
  constructor(private readonly interactionsService: InteractionsService) {}

  // Insertion polymorphe : le pipe sélectionne et valide le DTO selon `type`,
  // le service aiguille la construction de la ligne insérée.
  @Post()
  async create(
    @Body(InteractionBodyValidationPipe) dto: CreateInteractionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const data = await this.interactionsService.create(dto, user);

    return { success: true, data };
  }
}
