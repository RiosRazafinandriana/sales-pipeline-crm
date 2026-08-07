import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import {
  appelState,
  Column,
  InteractionActorType,
  InteractionsType,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { IColumnService, TransitionContext } from '../column-service.interface';
import { validateAs } from '../payload.validator';
import {
  a_recontacter_to_devis_a_envoyerDto,
  a_recontacter_to_perduDto,
} from './dto/a-recontacter.dto';

@Injectable()
export class ARecontacterColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload: any,
    context: TransitionContext = {},
  ): Promise<{ success: boolean }> {
    switch (tag_transition) {
      case Transition.A_RECONTACTER_VERS_PERDU:
        return this.changeStatusToPerdu(
          await validateAs(a_recontacter_to_perduDto, payload),
          tag_transition,
          context,
        );

      case Transition.A_RECONTACTER_VERS_DEVIS_A_ENVOYER:
        return this.changeStatusToDevisAEnvoyer(
          await validateAs(a_recontacter_to_devis_a_envoyerDto, payload),
          tag_transition,
          context,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.A_RECONTACTER}".`,
    );
  }

  private async changeStatusToPerdu(
    dto: a_recontacter_to_perduDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.PERDU,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.APPEL,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: dto.noteAppel,
          duree_appel: dto.duree_appel,
          statut_communication: dto.statut_communication,
        },
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: tag_transition,
        },
      ],
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }

  private async changeStatusToDevisAEnvoyer(
    dto: a_recontacter_to_devis_a_envoyerDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.DEVIS_A_ENVOYER,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.APPEL,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: dto.noteAppel,
          duree_appel: dto.duree_appel,
          statut_communication: appelState.A_REPONDU,
        },
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: tag_transition,
        },
      ],
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }
}
