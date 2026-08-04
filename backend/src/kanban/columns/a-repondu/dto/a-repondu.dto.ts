import { IsUUID } from 'class-validator';

export class base_a_reponduDto {
  @IsUUID()
  idLead!: string;

  @IsUUID()
  idCommercial!: string;

  @IsUUID()
  idQuote!: string;
}

export class a_repondu_to_acquisDto extends base_a_reponduDto {}

export class a_repondu_to_perduDto extends base_a_reponduDto {}

export class a_repondu_to_devis_a_envoyerDto extends base_a_reponduDto {}
