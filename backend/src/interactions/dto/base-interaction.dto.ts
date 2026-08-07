import { IsEnum, IsUUID } from 'class-validator';
import { InteractionsType } from 'src/domain';

// Types insérables directement via l'endpoint POST. `rappel` et
// `reponse_devis` sont créés par leurs transitions métier respectives, et `rdv`
// n'a pas encore de DTO : les exclure garde INTERACTION_DTO_BY_TYPE exhaustif.
export type PostableInteractionType = Exclude<
  InteractionsType,
  | InteractionsType.RAPPEL
  | InteractionsType.RDV
  | InteractionsType.REPONSE_DEVIS
  | InteractionsType.CONSULTATION_DEVIS
  | InteractionsType.RELANCE
>;

export abstract class BaseInteractionDto {
  @IsUUID()
  qualifiedLeadId!: string;

  @IsEnum(InteractionsType)
  type!: PostableInteractionType;
}
