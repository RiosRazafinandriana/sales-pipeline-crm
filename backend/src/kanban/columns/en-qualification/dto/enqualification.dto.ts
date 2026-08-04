import { IsEnum, IsInt, IsISO8601, IsOptional, IsString, IsUUID, Min } from "class-validator";
import { appelState } from "src/domain";

// Ne porte que les données saisies par le commercial. Le type des interactions,
// leur auteur et le statut d'arrivée du lead sont déterminés par la transition.
export class base_enqualificationDto {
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

export class enqualification_to_devis_a_envoyerDto extends base_enqualificationDto {}

export const STATUTS_PERTE_AUTORISES = [
    appelState.NON_ATTRIBUE,
    appelState.A_REPONDU,
] as const;

export class enqualification_to_perduDto extends base_enqualificationDto {
    @IsEnum(STATUTS_PERTE_AUTORISES)
    statut_communication!: (typeof STATUTS_PERTE_AUTORISES)[number]; // non attribué ou a_repondu (avec éventuellement en note la raison de la perte)
}

export const STATUTS_RECONTACT_AUTORISES = [
    appelState.NRP,
    appelState.MESSAGERIE,
    appelState.A_REPONDU,
] as const;

export class enqualification_to_arecontacterDto extends base_enqualificationDto {
    @IsString()
    @IsOptional()
    noteRappel?: string;

    @IsISO8601()
    recontactDate!: string; 

    @IsEnum(STATUTS_RECONTACT_AUTORISES)
    statut_communication!: (typeof STATUTS_RECONTACT_AUTORISES)[number]
}
