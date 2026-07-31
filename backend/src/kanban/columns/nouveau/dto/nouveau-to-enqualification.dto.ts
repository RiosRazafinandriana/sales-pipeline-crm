import { IsNotEmpty, IsOptional, IsString } from "class-validator";
import { Column, InteractionActorType, InteractionsType } from "../../../kanban.constants";

export class nouveau_to_enqualificationDto {
    @IsString()
    @IsNotEmpty()
    idLead!: string;
    
    @IsString()
    @IsNotEmpty()
    idCommercial!: string;

    @IsString()
    @IsOptional()
    status: string = Column.EN_QUALIFICATION;

    @IsString()
    @IsOptional()
    type: string = InteractionsType.CHANGEMENT_STATUT;

    @IsString()
    @IsOptional()
    auteur: string = InteractionActorType.COMMERCIAL;
}

