import { IsUUID } from "class-validator";

export class devis_a_envoyer_to_devis_envoyeDto {
    @IsUUID()
    idLead!: string;

    @IsUUID()
    idCommercial!: string;

    @IsUUID()
    idQuote!: string;
}