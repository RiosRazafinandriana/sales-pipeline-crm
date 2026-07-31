import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';
import { appelState, Canal } from '../../kanban/kanban.constants';

export class CreateAppelDto extends BaseInteractionDto {
  @IsInt()
  @Min(0)
  dureeAppel!: number;

  @IsEnum(appelState)
  statutCommunication!: appelState;

  @IsOptional()
  @IsEnum(Canal)
  canal?: Canal;

  @IsOptional()
  @IsString()
  contenu?: string;

  // Échéance de rappel : programme une interaction `rappel` en plus de l'appel.
  @IsOptional()
  @IsISO8601()
  recontactDate?: string;
}
