import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class nouveau_to_enqualificationDto {
    @IsString()
    @IsNotEmpty()
    idLead!: string;
    
    @IsString()
    @IsNotEmpty()
    idCommercial!: string;

    @IsString()
    @IsOptional()
    status: string = "en_qualification";

    @IsString()
    @IsOptional()
    type: string = "changement_statut";

    @IsString()
    @IsOptional()
    auteur: string = "commercial";
}

