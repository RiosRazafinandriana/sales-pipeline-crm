import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { LeadLifecycleService } from '../domain/state/lead-lifecycle.service';
import { InteractionType } from './interactions.constants';
import { InteractionsRepository } from './interactions.repository';
import { buildInteractionRow } from './interaction-row.factory';
import { CreateAppelDto, CreateInteractionDto } from './dto';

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
      return this.leadLifecycle.recordCallOutcome({
        leadId: dto.qualifiedLeadId,
        appel: row,
        outcome: appel.statutCommunication,
        chosenLeadStatus: appel.resultingLeadStatus,
        actor: user,
      });
    }

    // Interactions sans effet sur le statut du lead : insertion directe.
    return this.repository.create(row);
  }
}
