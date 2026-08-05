import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { InteractionsService } from './interactions.service';
import { RolesGuard } from 'src/auth/roles.guard';
import { Roles } from 'src/auth/roles.decorator';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { InteractionBodyValidationPipe } from './pipes/interaction-body-validation.pipe';
import type { CreateInteractionDto } from './dto';
import type { LeadInteractionsResponseDto } from './dto';
import { plainToInstance } from 'class-transformer';
import { CommentResponseDto } from './dto/get-commentaires-by-lead';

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

  @Get('leads/:leadId')
  async getLeadInteractions(
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ success: boolean; data: LeadInteractionsResponseDto }> {
    const data = await this.interactionsService.getLeadInteractions(
      leadId,
      user,
    );

    return { success: true, data };
  }

  @Get('/commentaires/:leadId')
  async getCommentsByLead(
    @Param('leadId', ParseUUIDPipe) leadId: string,
  ): Promise<{ success: boolean; data: CommentResponseDto[] }> {
    const commentaires =
      await this.interactionsService.getCommentaireBylead(leadId);

    const formattedComments = plainToInstance(
      CommentResponseDto,
      commentaires,
      {
        excludeExtraneousValues: true,
      },
    );

    return {
      success: true,
      data: formattedComments,
    };
  }
}
