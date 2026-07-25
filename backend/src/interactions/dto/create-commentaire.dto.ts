import { IsNotEmpty, IsString } from 'class-validator';
import { BaseInteractionDto } from './base-interaction.dto';

// type = 'commentaire' : note libre laissée par un commercial. Seul `contenu` est requis.
export class CreateCommentaireDto extends BaseInteractionDto {
  @IsString()
  @IsNotEmpty()
  contenu!: string;
}
