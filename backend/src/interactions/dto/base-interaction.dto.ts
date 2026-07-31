import { IsEnum, IsUUID } from 'class-validator';
import { InteractionsType } from '../../kanban/kanban.constants';

// Types insérables directement via l'endpoint POST. `rappel` est posé par le
// service quand un appel programme une échéance, et `rdv` n'a pas encore de DTO :
// les exclure garde INTERACTION_DTO_BY_TYPE exhaustif.
export type PostableInteractionType = Exclude<
  InteractionsType,
  InteractionsType.RAPPEL | InteractionsType.RDV
>;

export abstract class BaseInteractionDto {
  @IsUUID()
  qualifiedLeadId!: string;

  @IsEnum(InteractionsType)
  type!: PostableInteractionType;
}
