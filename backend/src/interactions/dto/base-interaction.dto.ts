import { IsEnum, IsUUID } from 'class-validator';
import { InteractionType } from '../interactions.constants';

// Champs communs à toutes les interactions, quel que soit le `type`.
// Les DTO spécifiques (commentaire, appel, message, changement_statut) en héritent
// et ajoutent leurs propres contraintes.
export abstract class BaseInteractionDto {
  @IsUUID()
  qualifiedLeadId!: string;

  @IsEnum(InteractionType)
  type!: InteractionType;
}
