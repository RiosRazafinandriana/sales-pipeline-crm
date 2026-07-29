import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { plainToInstance } from 'class-transformer';
import { LeadLifecycleService } from '../domain/state/lead-lifecycle.service';
import { InteractionType } from './interactions.constants';
import { InteractionsRepository } from './interactions.repository';
import { buildInteractionRow } from './interaction-row.factory';
import { CreateAppelDto, CreateInteractionDto } from './dto';
import { CommentResponseDto } from './dto/get-commentaires-by-lead';

@Injectable()
export class InteractionsService {
  constructor(
    private readonly repository: InteractionsRepository,
    private readonly leadLifecycle: LeadLifecycleService,
  ) {}

  async create(dto: CreateInteractionDto, user: AuthenticatedUser) {
    const row = buildInteractionRow(dto, user);

    // Un appel peut faire évoluer le statut du lead : on passe par
    // l'orchestrateur d'état, qui valide la transition, insère l'interaction
    // `appel` ET trace l'audit `changement_statut` dans une même opération.
    if (dto.type === InteractionType.APPEL) {
      const appel = dto as CreateAppelDto;
      return this.leadLifecycle.apply({
        leadId: dto.qualifiedLeadId,
        event: { source: 'appel', outcome: appel.statutCommunication },
        actor: user,
        chosenLeadStatus: appel.resultingLeadStatus,
        recontactDate: appel.recontactDate,
        interactions: [row],
      });
    }

    // Interactions sans effet sur le statut du lead : insertion directe.
    return this.repository.create(row);
  }

  async getCommentaireBylead(leadId: string): Promise<CommentResponseDto[]> {
    const commentaires = await this.repository.findCommentsByLeadId(leadId);

    // Transforme le tableau brut renvoyé par Supabase / Repository en instances de CommentResponseDto
    return plainToInstance(CommentResponseDto, commentaires, {
      excludeExtraneousValues: true,
    });
  }
}
