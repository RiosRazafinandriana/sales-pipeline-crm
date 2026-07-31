import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { plainToInstance } from 'class-transformer';
import {
  InteractionActorType,
  InteractionsType,
} from '../kanban/kanban.constants';
import { InteractionsRepository, InteractionRow } from './interactions.repository';
import { buildInteractionRow } from './interaction-row.factory';
import { CreateAppelDto, CreateInteractionDto } from './dto';
import { CommentResponseDto } from './dto/get-commentaires-by-lead';

@Injectable()
export class InteractionsService {
  constructor(private readonly repository: InteractionsRepository) {}

  // Insertion pure : aucune interaction ne fait évoluer le statut du lead, seul
  // le module kanban écrit `lead_status`.
  async create(dto: CreateInteractionDto, user: AuthenticatedUser) {
    const row = buildInteractionRow(dto, user);
    const rappel = this.rappelRowFor(dto, user);

    // L'appel et le rappel qu'il programme partent dans le même insert : ils ne
    // peuvent pas diverger.
    if (rappel) {
      const [appel] = await this.repository.createMany([row, rappel]);
      return appel;
    }

    return this.repository.create(row);
  }

  // Un appel assorti d'une échéance programme un rappel, tracé comme une
  // interaction distincte.
  private rappelRowFor(
    dto: CreateInteractionDto,
    user: AuthenticatedUser,
  ): InteractionRow | null {
    if (dto.type !== InteractionsType.APPEL) {
      return null;
    }

    const { recontactDate } = dto as CreateAppelDto;
    if (!recontactDate) {
      return null;
    }

    return {
      qualified_lead_id: dto.qualifiedLeadId,
      commercial_id: user.id,
      type: InteractionsType.RAPPEL,
      auteur_type: InteractionActorType.COMMERCIAL,
      canal: null,
      contenu: null,
      duree_appel: null,
      statut_communication: null,
      date_planifiee: recontactDate,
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
