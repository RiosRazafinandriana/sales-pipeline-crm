import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { plainToInstance } from 'class-transformer';
import { appelState, InteractionActorType, InteractionsType } from 'src/domain';
import { ProjectsService } from 'src/projects/projects.service';
import {
  InteractionsRepository,
  InteractionRow,
} from './interactions.repository';
import { buildInteractionRow } from './interaction-row.factory';
import {
  CreateAppelDto,
  CreateInteractionDto,
  LeadInteractionsResponseDto,
} from './dto';
import { CommentResponseDto } from './dto/get-commentaires-by-lead';

@Injectable()
export class InteractionsService {
  constructor(
    private readonly repository: InteractionsRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  // Insertion pure : aucune interaction ne fait évoluer le statut du lead, seul
  // le module kanban écrit `lead_status`.
  async create(dto: CreateInteractionDto, user: AuthenticatedUser) {
    const lead = await this.repository.findLeadProjectById(dto.qualifiedLeadId);
    if (!lead) {
      throw new NotFoundException(
        `Le lead "${dto.qualifiedLeadId}" n'existe pas.`,
      );
    }
    await this.projectsService.requireAccessibleProject(
      user.id,
      lead.project_id,
    );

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

  /**
   * Événement métier produit par le parcours public d'un devis. Cette méthode
   * interne ne fait volontairement évoluer aucun statut : elle garantit que la
   * réponse reste visible même si le Kanban avait déjà traité une autre réponse.
   */
  async recordSystemQuoteResponse(
    leadId: string,
    quoteId: string,
    content: string,
  ) {
    return this.repository.create({
      qualified_lead_id: leadId,
      commercial_id: null,
      devis_id: quoteId,
      type: InteractionsType.REPONSE_DEVIS,
      auteur_type: InteractionActorType.SYSTEME,
      canal: null,
      contenu: content,
      duree_appel: null,
      statut_communication: null,
      date_planifiee: null,
    });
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

  async getLeadInteractions(
    leadId: string,
    user: AuthenticatedUser,
  ): Promise<LeadInteractionsResponseDto> {
    const lead = await this.repository.findLeadProjectById(leadId);

    if (!lead) {
      throw new NotFoundException(`Le lead "${leadId}" n'existe pas.`);
    }

    await this.projectsService.requireAccessibleProject(
      user.id,
      lead.project_id,
    );

    const interactions = await this.repository.findAllByLeadId(leadId);
    const callCounts = interactions.reduce(
      (counts, interaction) => {
        if (interaction.type !== InteractionsType.APPEL.toString()) {
          return counts;
        }

        if (interaction.statut_communication === appelState.NRP.toString()) {
          counts.nrp += 1;
        } else if (
          interaction.statut_communication === appelState.MESSAGERIE.toString()
        ) {
          counts.messagerie += 1;
        }

        return counts;
      },
      { nrp: 0, messagerie: 0 },
    );

    return new LeadInteractionsResponseDto(leadId, callCounts, interactions);
  }
}
