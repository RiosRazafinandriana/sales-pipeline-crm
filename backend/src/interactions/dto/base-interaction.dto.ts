import { IsEnum, IsUUID } from 'class-validator';
import { InteractionsType } from 'src/domain';

// Types insérables directement via l'endpoint POST. `reponse_devis` est créé
// par son parcours métier, et `rdv`
// n'a pas encore de DTO : les exclure garde INTERACTION_DTO_BY_TYPE exhaustif.
export type PostableInteractionType = Exclude<
  InteractionsType,
  | InteractionsType.RDV
  | InteractionsType.REPONSE_DEVIS
  | InteractionsType.CONSULTATION_DEVIS
  | InteractionsType.RELANCE
  | InteractionsType.PAIEMENT
>;

export abstract class BaseInteractionDto {
  @IsUUID()
  qualifiedLeadId!: string;

  @IsEnum(InteractionsType)
  type!: PostableInteractionType;
}
