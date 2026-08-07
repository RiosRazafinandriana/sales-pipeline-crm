import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class a_relancer_to_a_reponduDto {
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

export class a_relancer_to_perduDto {
  @IsUUID()
  idLead!: string;

  @IsUUID()
  idCommercial!: string;

  @IsUUID()
  idQuote!: string;
}
