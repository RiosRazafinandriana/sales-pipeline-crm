import { Injectable, Logger, NotImplementedException } from "@nestjs/common";
import { IColumnService } from "../column-service.interface";
import { Column } from "../../kanban.constants";

@Injectable()
export class EnQualificationColumnService implements IColumnService {
  private readonly logger = new Logger(EnQualificationColumnService.name);

  async process(tag_transition: string): Promise<{ success: boolean }> {
    this.logger.warn(
      `Transition "${tag_transition}" demandée sur une colonne non implémentée.`,
    );

    throw new NotImplementedException(
      `La colonne "${Column.EN_QUALIFICATION}" n'est pas encore prise en charge.`,
    );
  }
}
