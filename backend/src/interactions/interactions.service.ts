import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { AuteurType, InteractionType } from './interactions.constants';
import {
  InteractionRow,
  InteractionsRepository,
} from './interactions.repository';
import {
  CreateAppelDto,
  CreateChangementStatutDto,
  CreateCommentaireDto,
  CreateInteractionDto,
  CreateMessageDto,
} from './dto';
import { plainToInstance } from 'class-transformer';
import { CommentResponseDto } from './dto/get-commentaires-by-lead';

// Fonction qui transforme un DTO validé (déjà aiguillé sur son type concret) en
// ligne d'insertion. Chaque type ne renseigne que ses colonnes pertinentes.
type InteractionBuilder = (
  dto: CreateInteractionDto,
  user: AuthenticatedUser,
) => InteractionRow;

@Injectable()
export class InteractionsService {
  constructor(private readonly repository: InteractionsRepository) {}

  async create(dto: CreateInteractionDto, user: AuthenticatedUser) {
    // Le pipe garantit que dto.type est valide, donc un builder existe toujours.
    const build = this.builders[dto.type];
    const row = build(dto, user);

    return this.repository.create(row);
  }

  // Registre polymorphe type d'interaction -> constructeur de ligne. Ajouter un
  // type revient à créer son DTO et à ajouter une entrée ici.
  private readonly builders: Record<InteractionType, InteractionBuilder> = {
    [InteractionType.COMMENTAIRE]: (dto, user) =>
      this.base(dto, user, {
        contenu: (dto as CreateCommentaireDto).contenu,
      }),

    [InteractionType.APPEL]: (dto, user) => {
      const appel = dto as CreateAppelDto;
      return this.base(dto, user, {
        contenu: appel.contenu ?? null,
        canal: appel.canal ?? null,
        duree_appel: appel.dureeAppel,
        statut_communication: appel.statutCommunication,
      });
    },

    [InteractionType.MESSAGE]: (dto, user) => {
      const message = dto as CreateMessageDto;
      return this.base(dto, user, {
        canal: message.canal,
        contenu: message.contenu,
        statut_communication: message.statutCommunication ?? null,
      });
    },

    [InteractionType.CHANGEMENT_STATUT]: (dto, user) =>
      this.base(dto, user, {
        contenu: (dto as CreateChangementStatutDto).contenu ?? null,
      }),
  };

  // Construit une ligne avec les colonnes communes (toutes les colonnes
  // spécifiques à null par défaut), puis applique les champs propres au type.
  private base(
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

  async getCommentaireBylead(leadId: string): Promise<CommentResponseDto[]> {
    const commentaires = await this.repository.findCommentsByLeadId(leadId);

    // Transforme le tableau brut renvoyé par Supabase / Repository en instances de CommentResponseDto
    return plainToInstance(CommentResponseDto, commentaires, {
      excludeExtraneousValues: true,
    });
  }
}
