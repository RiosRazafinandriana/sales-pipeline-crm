import { IsInt, IsOptional, IsString, IsUUID, Min } from "class-validator";
// Ne porte que les données saisies par le commercial. Le type des interactions,
// leur auteur et le statut d'arrivée du lead sont déterminés par la transition.
export class enqualification_to_devis_a_envoyerDto {
    @IsUUID()
    idLead!: string;

    @IsUUID()
    idCommercial!: string;

    @IsString()
    @IsOptional()
    note?: string;

    @IsInt()
    @Min(0)
    @IsOptional()
    duree_appel?: number;
}