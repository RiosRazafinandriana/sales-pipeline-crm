import { Inject, Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../../config/supabase.providers';
import { LeadStatus } from './lead-status.enum';

// Lecture de l'état courant du lead pour la couche de synchronisation.
// (Les écritures passent par le StateWriter, pas par ce repository.)
@Injectable()
export class LeadStateRepository {
  private readonly logger = new Logger(LeadStateRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  // Statut courant du lead, ou null si le lead n'existe pas.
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
}
