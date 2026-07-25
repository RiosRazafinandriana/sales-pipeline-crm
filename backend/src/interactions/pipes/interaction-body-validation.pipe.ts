import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { InteractionType } from '../interactions.constants';
import {
  BaseInteractionDto,
  CreateInteractionDto,
  INTERACTION_DTO_BY_TYPE,
} from '../dto';

// Validation polymorphe du corps de requête : NestJS ne résout pas une union
// discriminée au niveau racine du body, on sélectionne donc le DTO concret
// à partir de `type`, puis on valide en rejetant les champs non pertinents
// (whitelist + forbidNonWhitelisted).
@Injectable()
export class InteractionBodyValidationPipe implements PipeTransform {
  async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<CreateInteractionDto> {
    if (metadata.type !== 'body') {
      return value as CreateInteractionDto;
    }

    if (!value || typeof value !== 'object') {
      throw new BadRequestException('Corps de requête invalide.');
    }

    const type = (value as Record<string, unknown>).type;
    const dtoClass = INTERACTION_DTO_BY_TYPE[type as InteractionType];

    if (!dtoClass) {
      throw new BadRequestException(
        `Type d'interaction invalide. Valeurs autorisées : ${Object.values(
          InteractionType,
        ).join(', ')}.`,
      );
    }

    const instance = plainToInstance(dtoClass, value);
    const errors = await validate(instance as object, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    if (errors.length > 0) {
      throw new BadRequestException(this.flattenErrors(errors));
    }

    return instance as unknown as CreateInteractionDto;
  }

  private flattenErrors(errors: ValidationError[]): string[] {
    return errors.flatMap((error) =>
      error.constraints ? Object.values(error.constraints) : [],
    );
  }
}
