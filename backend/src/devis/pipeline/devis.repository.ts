import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import { StatutDevis } from 'src/domain';

type PipelineLeadRow = {
  qualification_lead: string | null;
  lead_status: string | null;
};

type PipelineQuoteRow = {
  devis_status: StatutDevis | null;
  qualified_leads: PipelineLeadRow | PipelineLeadRow[] | null;
};

type PipelineViewRow = PipelineLeadRow & {
  devis_status: StatutDevis | null;
};

@Injectable()
export class DevisRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  // Devis du projet (hors refusés) avec la qualification du lead associé.
  // `devis` n'a pas de project_id : on filtre via la jointure qualified_leads.
  async getPipelineRawForProject(
    projectId: string,
  ): Promise<PipelineViewRow[]> {
    const { data, error } = await this.supabase
      .from('devis')
      .select(
        `
          devis_status,
          qualified_leads!inner (
            project_id,
            qualification_lead,
            lead_status
          )
        `,
      )
      .eq('qualified_leads.project_id', projectId)
      .neq('devis_status', StatutDevis.REFUSE);

    if (error) {
      throw new Error(`[Repo] Erreur pipeline devis : ${error.message}`);
    }

    // On remonte la qualification et le statut du devis, l'agrégation se fait
    // au service.
    return ((data ?? []) as unknown as PipelineQuoteRow[]).map((row) => {
      const lead = Array.isArray(row.qualified_leads)
        ? row.qualified_leads[0]
        : row.qualified_leads;
      return {
        qualification_lead: lead?.qualification_lead ?? null,
        lead_status: lead?.lead_status ?? null,
        devis_status: row.devis_status ?? null,
      };
    });
  }
}
