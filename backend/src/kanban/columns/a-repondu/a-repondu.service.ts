import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import {
  Column,
  InteractionActorType,
  InteractionsType,
  StatutDevis,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { IColumnService, TransitionContext } from '../column-service.interface';
import { validateAs } from '../payload.validator';
import {
  a_repondu_to_acquisDto,
  a_repondu_to_devis_a_envoyerDto,
  a_repondu_to_perduDto,
} from './dto/a-repondu.dto';

@Injectable()
export class AReponduColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload: any,
    context: TransitionContext = {},
  ): Promise<{ success: boolean }> {
    switch (tag_transition) {
      case Transition.A_REPONDU_VERS_ACQUIS:
        return this.changeStatusToAcquis(
          await validateAs(a_repondu_to_acquisDto, payload),
          tag_transition,
          context,
        );

      case Transition.A_REPONDU_VERS_DEVIS_A_ENVOYER:
        return this.changeStatusToDevisAEnvoyer(
          await validateAs(a_repondu_to_devis_a_envoyerDto, payload),
          tag_transition,
          context,
        );

      case Transition.A_REPONDU_VERS_PERDU:
        return this.changeStatusToPerdu(
          await validateAs(a_repondu_to_perduDto, payload),
          tag_transition,
          context,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.A_REPONDU}".`,
    );
  }

  private async changeStatusToAcquis(
    dto: a_repondu_to_acquisDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.ACQUIS,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: tag_transition,
        },
      ],
      // Une affaire gagnée n'est pas nécessairement payée. Le devis reste
      // signé ; seul l'enregistrement d'un règlement peut le passer à `payé`.
      quote: {
        idQuote: dto.idQuote,
      },
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }

  private async changeStatusToDevisAEnvoyer(
    dto: a_repondu_to_devis_a_envoyerDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.DEVIS_A_ENVOYER,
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
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }

  private async changeStatusToPerdu(
    dto: a_repondu_to_perduDto,
    tag_transition: string,
    context: TransitionContext,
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
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }
}
