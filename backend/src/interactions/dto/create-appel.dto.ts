import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';
import { Canal, StatutCommunication } from '../interactions.constants';

// type = 'appel' : trace d'un appel. Durée et statut de communication requis,
// canal et notes (contenu) optionnels.
export class CreateAppelDto extends BaseInteractionDto {
  @IsInt()
  @Min(0)
  dureeAppel!: number;

  @IsEnum(StatutCommunication)
  statutCommunication!: StatutCommunication;

  @IsOptional()
  @IsEnum(Canal)
  canal?: Canal;

  @IsOptional()
  @IsString()
  contenu?: string;
}
