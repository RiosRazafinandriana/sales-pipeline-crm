import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';

export class CreateRappelDto extends BaseInteractionDto {
  @IsISO8601()
  datePlanifiee!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  contenu?: string;
}
