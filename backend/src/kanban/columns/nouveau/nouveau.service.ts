import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
} from "@nestjs/common";
import { IColumnService } from "../column-service.interface";
import { KanbanRepository } from "src/kanban/kanban.repository";
import { nouveau_to_enqualificationDto } from "./dto/nouveau-to-enqualification.dto";
import { plainToInstance } from "class-transformer";
import { validate, ValidationError } from "class-validator";
import { Column, Transition } from "../../kanban.constants";

@Injectable()
export class NouveauColumnService implements IColumnService {
  constructor(private readonly kanbanRepository: KanbanRepository) {}

  async process(tag_transition: string, payload: any) {

    const dto = plainToInstance(nouveau_to_enqualificationDto, payload)

    const errors = await validate(dto)

    if (errors.length > 0) {
      throw new BadRequestException(this.flattenErrors(errors))
    }

    switch(tag_transition) {
      case Transition.NOUVEAU_VERS_EN_QUALIFICATION:
        return this.changeStatusToEnQualification(payload, tag_transition)
    }

    throw new UnprocessableEntityException(
      `La transition "${tag_transition}" n'est pas autorisée depuis la colonne "${Column.NOUVEAU}".`,
    )
  }

  private async changeStatusToEnQualification(payload:any, contenu: string) {
    await this.kanbanRepository.setLeadStatus(payload.idLead, payload.status)
    await this.kanbanRepository.createInteractionStatusChange(payload.idLead, payload.idCommercial, payload.type, payload.auteur, contenu)

    return { success: true }
  }

  private flattenErrors(errors: ValidationError[]): string[] {
    return errors.flatMap((error) =>
      error.constraints ? Object.values(error.constraints) : [],
    )
  }
}