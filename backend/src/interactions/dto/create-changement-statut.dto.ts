import { IsOptional, IsString } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';

// type = 'changement_statut' : trace d'un changement de statut du lead.
// `contenu` optionnel (ex: description "nouveau → contacté").
export class CreateChangementStatutDto extends BaseInteractionDto {
  @IsOptional()
  @IsString()
  contenu?: string;
}
