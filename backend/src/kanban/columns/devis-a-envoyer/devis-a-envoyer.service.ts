import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { IColumnService, TransitionContext } from '../column-service.interface';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import {
  Column,
  InteractionActorType,
  InteractionsType,
  StatutDevis,
  Transition,
} from 'src/domain';
import { devis_a_envoyer_to_devis_envoyeDto } from './dto/devis-a-envoyer-to-devis-envoye.dto';
import { validateAs } from '../payload.validator';

@Injectable()
export class DevisAEnvoyerColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload?: any,
    context: TransitionContext = {},
  ): Promise<{ success: boolean }> {
    switch (tag_transition) {
      case Transition.DEVIS_A_ENVOYER_VERS_DEVIS_ENVOYE:
        return this.changeStatusToDevisEnvoye(
          await validateAs(devis_a_envoyer_to_devis_envoyeDto, payload),
          tag_transition,
          context,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.DEVIS_A_ENVOYER}".`,
    );
  }

  private async changeStatusToDevisEnvoye(
    dto: devis_a_envoyer_to_devis_envoyeDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.DEVIS_ENVOYE,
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
        quoteStatus: StatutDevis.ENVOYE,
      },
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }
}
