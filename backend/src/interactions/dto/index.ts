import {
  InteractionType,
  PostableInteractionType,
} from '../interactions.constants';
import { BaseInteractionDto } from './base-interaction.dto';
import { CreateCommentaireDto } from './create-commentaire.dto';
import { CreateAppelDto } from './create-appel.dto';
import { CreateMessageDto } from './create-message.dto';
import { CreateChangementStatutDto } from './create-changement-statut.dto';

export type CreateInteractionDto =
  | CreateCommentaireDto
  | CreateAppelDto
  | CreateMessageDto
  | CreateChangementStatutDto;

export const INTERACTION_DTO_BY_TYPE: Record<
  PostableInteractionType,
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
