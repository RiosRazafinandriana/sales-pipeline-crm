import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import {
  Column,
  InteractionActorType,
  InteractionsType,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { IColumnService, TransitionContext } from '../column-service.interface';
import { validateAs } from '../payload.validator';
import {
  devis_envoye_to_a_reponduDto,
  devis_envoye_to_a_relancerDto,
} from './dto/devis-envoye.dto';

@Injectable()
export class DevisEnvoyeColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload: any,
    context: TransitionContext = {},
  ): Promise<{ success: boolean }> {
    switch (tag_transition) {
      case Transition.DEVIS_ENVOYE_VERS_A_REPONDU:
        return this.changeStatusToARepondu(
          await validateAs(devis_envoye_to_a_reponduDto, payload),
          tag_transition,
          context,
        );

      case Transition.DEVIS_ENVOYE_VERS_A_RELANCER:
        return this.changeStatusToARelancer(
          await validateAs(devis_envoye_to_a_relancerDto, payload),
          tag_transition,
          context,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.DEVIS_ENVOYE}".`,
    );
  }

  private async changeStatusToARepondu(
    dto: devis_envoye_to_a_reponduDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    const auteur = dto.idCommercial
      ? InteractionActorType.COMMERCIAL
      : InteractionActorType.SYSTEME;

    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.A_REPONDU,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          idQuote: dto.idQuote,
          type: InteractionsType.REPONSE_DEVIS,
          auteur,
          contenu: dto.contenu,
        },
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur,
          contenu: tag_transition,
        },
      ],
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }

  private async changeStatusToARelancer(
    dto: devis_envoye_to_a_relancerDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    const auteur = dto.idCommercial
      ? InteractionActorType.COMMERCIAL
      : InteractionActorType.SYSTEME;

    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.A_RELANCER,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur,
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
