import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface';
import { AuteurType, InteractionType } from './interactions.constants';
import { InteractionRow } from './interactions.repository';
import {
  CreateAppelDto,
  CreateChangementStatutDto,
  CreateCommentaireDto,
  CreateInteractionDto,
  CreateMessageDto,
} from './dto';

// Fabrique pure : transforme un DTO validé (déjà aiguillé sur son type concret)
// en ligne d'insertion `interactions`. Extraite du service pour être réutilisée
// par l'orchestrateur d'état (qui doit construire l'interaction causale — ex.
// l'appel — pour l'inclure dans le plan d'écriture atomique). Aucune I/O ici.
type InteractionBuilder = (
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
) => InteractionRow;

// Colonnes communes (les colonnes spécifiques à null par défaut), puis champs
// propres au type.
function base(
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
  specific: Partial<InteractionRow>,
): InteractionRow {
  return {
    qualified_lead_id: dto.qualifiedLeadId,
    commercial_id: user.id,
    type: dto.type,
    auteur_type: AuteurType.COMMERCIAL,
    canal: null,
    contenu: null,
    duree_appel: null,
    statut_communication: null,
    ...specific,
  };
}

// Registre polymorphe type d'interaction -> constructeur de ligne. Ajouter un
// type revient à créer son DTO et à ajouter une entrée ici.
const builders: Record<InteractionType, InteractionBuilder> = {
  [InteractionType.COMMENTAIRE]: (dto, user) =>
    base(dto, user, {
      contenu: (dto as CreateCommentaireDto).contenu,
    }),

  [InteractionType.APPEL]: (dto, user) => {
    const appel = dto as CreateAppelDto;
    return base(dto, user, {
      contenu: appel.contenu ?? null,
      canal: appel.canal ?? null,
      duree_appel: appel.dureeAppel,
      statut_communication: appel.statutCommunication,
    });
  },

  [InteractionType.MESSAGE]: (dto, user) => {
    const message = dto as CreateMessageDto;
    return base(dto, user, {
      canal: message.canal,
      contenu: message.contenu,
      statut_communication: message.statutCommunication ?? null,
    });
  },

  [InteractionType.CHANGEMENT_STATUT]: (dto, user) =>
    base(dto, user, {
      contenu: (dto as CreateChangementStatutDto).contenu ?? null,
    }),
};

export function buildInteractionRow(
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
): InteractionRow {
  // Le pipe garantit que dto.type est valide, donc un builder existe toujours.
  return builders[dto.type](dto, user);
}
