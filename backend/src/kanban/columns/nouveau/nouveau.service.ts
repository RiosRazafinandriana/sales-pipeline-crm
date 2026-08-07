import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { IColumnService, TransitionContext } from '../column-service.interface';
import { KanbanRepository } from 'src/kanban/kanban.repository';
import { nouveau_to_enqualificationDto } from './dto/nouveau-to-enqualification.dto';
import { validateAs } from '../payload.validator';
import {
  Column,
  InteractionActorType,
  InteractionsType,
  Transition,
} from 'src/domain';

@Injectable()
export class NouveauColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(
    tag_transition: Transition,
    payload: any,
    context: TransitionContext = {},
  ) {
    switch (tag_transition) {
      case Transition.NOUVEAU_VERS_EN_QUALIFICATION:
        return this.changeStatusToEnQualification(
          await validateAs(nouveau_to_enqualificationDto, payload),
          tag_transition,
          context,
        );
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.NOUVEAU}".`,
    );
  }

  private async changeStatusToEnQualification(
    dto: nouveau_to_enqualificationDto,
    contenu: string,
    context: TransitionContext,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.EN_QUALIFICATION,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.CHANGEMENT_STATUT,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: contenu,
        },
      ],
      ...(context.expectedVersion === undefined
        ? {}
        : { expectedVersion: context.expectedVersion }),
    });

    return { success: true };
  }
}
