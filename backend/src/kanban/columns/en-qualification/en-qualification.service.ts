import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { IColumnService } from "../column-service.interface";
import { Column, InteractionActorType, InteractionsType, Transition } from "../../kanban.constants";
import { KanbanRepository } from "src/kanban/kanban.repository";
import { validateAs } from "../payload.validator";
import { enqualification_to_devis_a_envoyerDto } from "./dto/enqualification-to-devis-a-envoyer.dto";

@Injectable()
export class EnQualificationColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(tag_transition: Transition, payload: any) {

    switch(tag_transition) {
      case Transition.EN_QUALIFICATION_VERS_DEVIS_A_ENVOYER:
        return this.changeStatusToDevisAEnvoyer(
          await validateAs(enqualification_to_devis_a_envoyerDto, payload),
          tag_transition,
        )
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.EN_QUALIFICATION}".`,
    )
  }

  private async changeStatusToDevisAEnvoyer(
    dto: enqualification_to_devis_a_envoyerDto,
    tag_transition: string,
  ) {
    await this.kanbanRepository.applyTransition({
      idLead: dto.idLead,
      leadStatus: Column.DEVIS_A_ENVOYER,
      interactions: [
        {
          idCommercial: dto.idCommercial,
          type: InteractionsType.APPEL,
          auteur: InteractionActorType.COMMERCIAL,
          contenu: dto.note,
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
    })

    return { success: true }
  }
}
