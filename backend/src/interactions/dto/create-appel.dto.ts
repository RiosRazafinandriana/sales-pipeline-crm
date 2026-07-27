import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';
import { Canal, StatutAppel } from '../interactions.constants';
import { LeadStatus } from '../../domain/state/lead-status.enum';

export class CreateAppelDto extends BaseInteractionDto {
  @IsInt()
  @Min(0)
  dureeAppel!: number;

  @IsEnum(StatutAppel)
  statutCommunication!: StatutAppel;

  @IsOptional()
  @IsEnum(Canal)
  canal?: Canal;

  @IsOptional()
  @IsString()
  contenu?: string;

  @IsOptional()
  @IsEnum(LeadStatus)
  resultingLeadStatus?: LeadStatus;
}
