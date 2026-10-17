import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Column, Transition } from 'src/domain';
import { ColumnResolver } from './columns/column.resolver';
import { KanbanRepository } from './kanban.repository';
import { InteractionsService } from 'src/interactions/interactions.service';

@Injectable()
export class KanbanTransitionService {
  constructor(
    private readonly columnResolver: ColumnResolver,
    private readonly kanbanRepository: KanbanRepository,
    private readonly interactionsService: InteractionsService,
  ) {}

  async execute(
    sourceColumn: Column,
    transition: Transition,
    payload: Record<string, unknown>,
  ): Promise<{ success: boolean }> {
    const leadId = payload.idLead;
    if (typeof leadId !== 'string' || leadId.length === 0) {
      throw new BadRequestException("L'identifiant du lead est obligatoire.");
    }

    const snapshot =
      await this.kanbanRepository.getLeadTreatmentSnapshot(leadId);
    if (!snapshot) {
      throw new NotFoundException('Lead introuvable.');
    }
    if (snapshot.lead_status !== sourceColumn) {
      throw new ConflictException(
        `La carte n'est plus dans la colonne "${sourceColumn}". Son statut actuel est "${snapshot.lead_status}".`,
      );
    }

    return this.columnResolver
      .getService(sourceColumn)
      .process(transition, payload, { expectedVersion: snapshot.version });
  }

  async recordQuoteResponse(payload: {
    idLead: string;
    idQuote: string;
    contenu: string;
    idCommercial?: string;
  }): Promise<{ success: boolean; alreadyProcessed: boolean }> {
    const snapshot = await this.kanbanRepository.getLeadTreatmentSnapshot(
      payload.idLead,
    );
    if (!snapshot) throw new NotFoundException('Lead introuvable.');

    if (
      !(await this.kanbanRepository.quoteBelongsToLead(
        payload.idQuote,
        payload.idLead,
      ))
    ) {
      throw new NotFoundException("Ce devis n'appartient pas au lead indiqué.");
    }

    if (snapshot.lead_status === Column.A_REPONDU) {
      return { success: true, alreadyProcessed: true };
    }

    const transition =
      snapshot.lead_status === Column.DEVIS_ENVOYE
        ? Transition.DEVIS_ENVOYE_VERS_A_REPONDU
        : snapshot.lead_status === Column.A_RELANCER
          ? Transition.A_RELANCER_VERS_A_REPONDU
          : null;
    if (!transition) {
      throw new ConflictException(
        `Une réponse au devis ne peut pas être enregistrée depuis la colonne "${snapshot.lead_status}".`,
      );
    }

    try {
      await this.columnResolver
        .getService(snapshot.lead_status)
        .process(transition, payload, { expectedVersion: snapshot.version });
    } catch (error) {
      const current = await this.kanbanRepository.getLeadTreatmentSnapshot(
        payload.idLead,
      );
      if (current?.lead_status === Column.A_REPONDU) {
        return { success: true, alreadyProcessed: true };
      }
      throw error;
    }
    return { success: true, alreadyProcessed: false };
  }

  /**
   * Une acceptation est un jalon à conserver même si une réponse précédente a
   * déjà placé le lead dans `a_repondu`. Dans le parcours normal, la transition
   * crée l'interaction et change la colonne atomiquement. Si cette transition a
   * déjà eu lieu, on ajoute seulement l'événement d'acceptation manquant.
   */
  async recordAcceptedQuoteResponse(payload: {
    idLead: string;
    idQuote: string;
    contenu: string;
  }): Promise<{ success: boolean; alreadyProcessed: boolean }> {
    const result = await this.recordQuoteResponse(payload);
    if (result.alreadyProcessed) {
      await this.interactionsService.recordSystemQuoteResponse(
        payload.idLead,
        payload.idQuote,
        payload.contenu,
      );
    }
    return result;
  }
}
