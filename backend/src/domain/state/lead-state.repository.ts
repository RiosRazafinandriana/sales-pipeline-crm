import { Inject, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../../config/supabase.providers';
import { InteractionType } from '../../interactions/interactions.constants';
import { LeadStatus } from './lead-status.enum';

@Injectable()
export class LeadStateRepository {
  private readonly logger = new Logger(LeadStateRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async getStatus(leadId: string): Promise<LeadStatus | null> {
    const { data, error } = await this.supabase
      .from('qualified_leads')
      .select('lead_status')
      .eq('id', leadId)
      .maybeSingle();

    if (error) {
      this.logger.error(
        `getStatus (code ${error.code}): ${error.message}`,
        error.details,
      );
      throw new InternalServerErrorException(
        'Erreur lors de la lecture du statut du lead.',
      );
    }

    if (data === null) {
      return null;
    }
    return data.lead_status as LeadStatus;
  }

  async hasAppel(leadId: string): Promise<boolean> {
    const { count, error } = await this.supabase
      .from('interactions')
      .select('id', { count: 'exact', head: true })
      .eq('qualified_lead_id', leadId)
      .eq('type', InteractionType.APPEL);

    if (error) {
      this.logger.error(
        `hasAppel (code ${error.code}): ${error.message}`,
        error.details,
      );
      throw new InternalServerErrorException(
        "Erreur lors de la lecture de l'historique d'appels du lead.",
      );
    }

    return (count ?? 0) > 0;
  }
}
