// Factory Pattern : Registry-based Factory via Record et classe constructible pour l'instanciation

import { InteractionsType } from 'src/domain';
import {
  BaseInteractionDto,
  PostableInteractionType,
} from './base-interaction.dto';
import { CreateCommentaireDto } from './create-commentaire.dto';
import { CreateAppelDto } from './create-appel.dto';
import { CreateMessageDto } from './create-message.dto';
import { CreateChangementStatutDto } from './create-changement-statut.dto';
import { LeadInteractionsResponseDto } from './lead-interactions-response.dto';

export type CreateInteractionDto =
  | CreateCommentaireDto
  | CreateAppelDto
  | CreateMessageDto
  | CreateChangementStatutDto;

export const INTERACTION_DTO_BY_TYPE: Record<
  PostableInteractionType,
  new () => BaseInteractionDto
> = {
  [InteractionsType.COMMENTAIRE]: CreateCommentaireDto,
  [InteractionsType.APPEL]: CreateAppelDto,
  [InteractionsType.MESSAGE]: CreateMessageDto,
  [InteractionsType.CHANGEMENT_STATUT]: CreateChangementStatutDto,
};

export {
  BaseInteractionDto,
  CreateCommentaireDto,
  CreateAppelDto,
  CreateMessageDto,
  CreateChangementStatutDto,
  LeadInteractionsResponseDto,
  type PostableInteractionType
};

export type {
  InteractionCallCountsDto,
  InteractionCommercialDto,
  InteractionHistoryItemDto,
} from './lead-interactions-response.dto';