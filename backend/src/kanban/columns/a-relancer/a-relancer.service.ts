import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import {
  Column,
  InteractionActorType,
  InteractionsType,
  StatutDevis,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { IColumnService } from '../column-service.interface';
import { validateAs } from '../payload.validator';
import { a_relancer_to_perduDto } from './dto/a-relancer.dto';

@Injectable()
export class ARelancerColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload: any,
  ): Promise<{ success: boolean }> {
    switch (tag_transition) {
      case Transition.A_RELANCER_VERS_PERDU:
        return this.changeStatusToPerdu(
          await validateAs(a_relancer_to_perduDto, payload),
          tag_transition,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.A_RELANCER}".`,
    );
  }

  private async changeStatusToPerdu(
    dto: a_relancer_to_perduDto,
    tag_transition: string,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.PERDU,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: tag_transition,
        },
      ],
      quote: {
        idQuote: dto.idQuote,
        quoteStatus: StatutDevis.REFUSE,
      },
    });

    return { success: true };
  }
}
