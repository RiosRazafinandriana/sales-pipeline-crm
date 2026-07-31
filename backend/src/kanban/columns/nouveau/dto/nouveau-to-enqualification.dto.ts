import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export class nouveau_to_enqualificationDto {
    @IsString()
    @IsNotEmpty()
    idLead!: string;
    
    @IsString()
    @IsNotEmpty()
    idCommercial!: string;
}

