import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { appelState } from 'src/domain';

export class base_a_recontacterDto {
  @IsUUID()
  idLead!: string;

  @IsUUID()
  idCommercial!: string;

  @IsString()
  @IsOptional()
  noteAppel?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  duree_appel?: number;
}

export const STATUTS_PERTE_DEPUIS_RECONTACT_AUTORISES = [
  appelState.NON_ATTRIBUE,
  appelState.A_REPONDU,
] as const;

export class a_recontacter_to_perduDto extends base_a_recontacterDto {
  @IsEnum(STATUTS_PERTE_DEPUIS_RECONTACT_AUTORISES)
  statut_communication!: (typeof STATUTS_PERTE_DEPUIS_RECONTACT_AUTORISES)[number];
}

export class a_recontacter_to_devis_a_envoyerDto extends base_a_recontacterDto {}
