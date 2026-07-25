import { InteractionType } from '../interactions.constants';
import { BaseInteractionDto } from './base-interaction.dto';
import { CreateCommentaireDto } from './create-commentaire.dto';
import { CreateAppelDto } from './create-appel.dto';
import { CreateMessageDto } from './create-message.dto';
import { CreateChangementStatutDto } from './create-changement-statut.dto';

// Union discriminée sur `type` : le pipe de validation choisit le DTO concret
// à partir de INTERACTION_DTO_BY_TYPE, le service aiguille l'insertion dessus.
export type CreateInteractionDto =
  | CreateCommentaireDto
  | CreateAppelDto
  | CreateMessageDto
  | CreateChangementStatutDto;

// Table de correspondance type -> classe DTO. Ajouter un nouveau type d'interaction
// se limite à créer son DTO et à l'enregistrer ici (+ un builder côté service).
export const INTERACTION_DTO_BY_TYPE: Record<
  InteractionType,
  new () => BaseInteractionDto
> = {
  [InteractionType.COMMENTAIRE]: CreateCommentaireDto,
  [InteractionType.APPEL]: CreateAppelDto,
  [InteractionType.MESSAGE]: CreateMessageDto,
  [InteractionType.CHANGEMENT_STATUT]: CreateChangementStatutDto,
};

export {
  BaseInteractionDto,
  CreateCommentaireDto,
  CreateAppelDto,
  CreateMessageDto,
  CreateChangementStatutDto,
};
