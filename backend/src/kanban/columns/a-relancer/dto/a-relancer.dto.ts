import { IsUUID } from 'class-validator';

export class a_relancer_to_perduDto {
  @IsUUID()
  idLead!: string;

  @IsUUID()
  idCommercial!: string;

  @IsUUID()
  idQuote!: string;
}
