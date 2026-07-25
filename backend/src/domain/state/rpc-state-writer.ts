import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../../config/supabase.providers';
import {
  StateWritePlan,
  StateWriteResult,
  StateWriter,
} from './state-writer';

// Implémentation atomique du StateWriter : délègue à la fonction Postgres
// `apply_lead_state_change` (cf. database/schema.sql) via `.rpc()`. La fonction
// applique la mise à jour du statut ET les insertions d'interactions dans une
// seule transaction — statut et audit ne peuvent plus diverger. La fonction ne
// porte aucune règle métier : elle exécute un plan déjà décidé par la couche
// domaine.
@Injectable()
export class RpcStateWriter implements StateWriter {
  private readonly logger = new Logger(RpcStateWriter.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async apply(plan: StateWritePlan): Promise<StateWriteResult> {
    const { data, error } = await this.supabase.rpc('apply_lead_state_change', {
      p_lead_update: plan.leadUpdate
        ? {
            leadId: plan.leadUpdate.leadId,
            newStatus: plan.leadUpdate.newStatus,
          }
        : null,
      p_interactions: plan.interactions,
    });

    if (error) {
      this.handleError(error);
    }

    const result = (data ?? {}) as {
      lead?: Record<string, unknown> | null;
      interactions?: Record<string, unknown>[];
    };

    return {
      lead: result.lead ?? null,
      interactions: result.interactions ?? [],
    };
  }

  private handleError(error: PostgrestError): never {
    const logLine = `apply_lead_state_change (code ${error.code}): ${error.message}`;

    switch (error.code) {
      case 'P0002':
        // no_data_found levé par la fonction : lead ciblé par la mise à jour absent.
        this.logger.warn(logLine);
        throw new NotFoundException("Le lead ciblé n'existe pas.");
      case '23503':
        // Violation de FK sur une interaction (qualified_lead_id/commercial_id).
        this.logger.warn(logLine);
        throw new NotFoundException("Le lead qualifié ciblé n'existe pas.");
      case '22P02':
        this.logger.warn(logLine);
        throw new BadRequestException(
          'Identifiant ou format de donnée invalide.',
        );
      default:
        this.logger.error(logLine, error.details);
        throw new InternalServerErrorException(
          "Erreur lors de la mise à jour de l'état du lead.",
        );
    }
  }
}
