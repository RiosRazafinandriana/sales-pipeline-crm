import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class devis_envoye_to_a_reponduDto {
  @IsUUID()
  idLead!: string;

  @IsUUID()
  @IsOptional()
  idCommercial?: string;

  @IsUUID()
  idQuote!: string;

  @IsString()
  @IsNotEmpty()
  contenu!: string;
}

export class devis_envoye_to_a_relancerDto {
  @IsUUID()
  idLead!: string;

  @IsUUID()
  @IsOptional()
  idCommercial?: string;

  @IsUUID()
  idQuote!: string;
}
