import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { InteractionActorType, InteractionsType } from 'src/domain';
import { InteractionRow } from './interactions.repository';
import {
  CreateAppelDto,
  CreateChangementStatutDto,
  CreateCommentaireDto,
  CreateInteractionDto,
  CreateMessageDto,
  CreateRappelDto,
  PostableInteractionType,
} from './dto';

type InteractionBuilder = (
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
) => InteractionRow;

function base(
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
  specific: Partial<InteractionRow>,
): InteractionRow {
  return {
    qualified_lead_id: dto.qualifiedLeadId,
    commercial_id: user.id,
    type: dto.type,
    auteur_type: InteractionActorType.COMMERCIAL,
    canal: null,
    contenu: null,
    duree_appel: null,
    statut_communication: null,
    date_planifiee: null,
    ...specific,
  };
}

const builders: Record<PostableInteractionType, InteractionBuilder> = {
  [InteractionsType.COMMENTAIRE]: (dto, user) =>
    base(dto, user, {
      contenu: (dto as CreateCommentaireDto).contenu,
    }),

  [InteractionsType.APPEL]: (dto, user) => {
    const appel = dto as CreateAppelDto;
    return base(dto, user, {
      contenu: appel.contenu ?? null,
      canal: appel.canal ?? null,
      duree_appel: appel.dureeAppel,
      statut_communication: appel.statutCommunication,
    });
  },

  [InteractionsType.MESSAGE]: (dto, user) => {
    const message = dto as CreateMessageDto;
    return base(dto, user, {
      canal: message.canal,
      contenu: message.contenu,
      statut_communication: message.statutCommunication ?? null,
    });
  },

  [InteractionsType.CHANGEMENT_STATUT]: (dto, user) =>
    base(dto, user, {
      contenu: (dto as CreateChangementStatutDto).contenu ?? null,
    }),

  [InteractionsType.RAPPEL]: (dto, user) => {
    const reminder = dto as CreateRappelDto;
    return base(dto, user, {
      contenu: reminder.contenu ?? null,
      date_planifiee: reminder.datePlanifiee,
    });
  },
};

export function buildInteractionRow(
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
): InteractionRow {
  return builders[dto.type](dto, user);
}
