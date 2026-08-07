import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { IColumnService, TransitionContext } from '../column-service.interface';
import {
  appelState,
  Column,
  InteractionActorType,
  InteractionsType,
  Transition,
} from 'src/domain';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { validateAs } from '../payload.validator';
import {
  enqualification_to_arecontacterDto,
  enqualification_to_devis_a_envoyerDto,
  enqualification_to_perduDto,
} from './dto/enqualification.dto';

@Injectable()
export class EnQualificationColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload: any,
    context: TransitionContext = {},
  ) {
    switch (tag_transition) {
      case Transition.EN_QUALIFICATION_VERS_DEVIS_A_ENVOYER:
        return this.changeStatusToDevisAEnvoyer(
          await validateAs(enqualification_to_devis_a_envoyerDto, payload),
          tag_transition,
          context,
        );

      case Transition.EN_QUALIFICATION_VERS_PERDU:
        return this.changeStatusToPerdu(
          await validateAs(enqualification_to_perduDto, payload),
          tag_transition,
          context,
        );

      case Transition.EN_QUALIFICATION_VERS_A_RECONTACTER:
        return this.changeStatusToARecontacter(
          await validateAs(enqualification_to_arecontacterDto, payload),
          tag_transition,
          context,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.EN_QUALIFICATION}".`,
    );
  }

  private async changeStatusToDevisAEnvoyer(
    dto: enqualification_to_devis_a_envoyerDto,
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

  private async changeStatusToPerdu(
    dto: enqualification_to_perduDto,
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

  private async changeStatusToARecontacter(
    dto: enqualification_to_arecontacterDto,
    tag_transition: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.A_RECONTACTER,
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
          type: InteractionsType.RAPPEL,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: dto.noteRappel,
          date_planifiee: dto.recontactDate,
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
