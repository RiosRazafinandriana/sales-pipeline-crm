import { Inject, Injectable, Logger } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import { Column, StatutDevis } from 'src/domain';

// Lignes brutes de devis nécessaires au calcul des KPI, scopées à un projet.
// `devis_status` est typé sur l'enum par commodité de lecture, mais la colonne
// est un TEXT libre en base : le typage est une assertion, pas une garantie.
export interface DevisKpiRow {
  amount_ttc: number | null;
  devis_status: StatutDevis | null;
  sent_at: string | null;
  signed_at: string | null;
  created_at: string | null;
}

@Injectable()
export class KpiRepository {
  private readonly logger = new Logger(KpiRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  // Devis du projet. `devis` n'a pas de project_id : on filtre via la jointure
  // qualified_leads.project_id (le lead qualifié porte le projet).
  async getDevisRawForProject(projectId: string): Promise<DevisKpiRow[]> {
    const { data, error } = await this.supabase
      .from('devis')
      .select(
        `
          amount_ttc,
          devis_status,
          sent_at,
          signed_at,
          created_at,
          qualified_leads!inner (
            project_id
          )
        `,
      )
      .eq('qualified_leads.project_id', projectId);

    if (error) {
      this.logger.error('Erreur lors de la requête devis KPI', error);
      throw new Error(error.message);
    }

    return (data ?? []) as unknown as DevisKpiRow[];
  }

  // Dates de création des leads qualifiés du projet depuis une date limite
  // (12 mois glissants). Sert au bucketing mensuel et au comptage des
  // nouveaux leads du mois courant.
  async getQualifiedLeadsCreatedAt(
    projectId: string,
    sinceIso: string,
  ): Promise<{ created_at: string | null }[]> {
    const { data, error } = await this.supabase
      .from('qualified_leads')
      .select('created_at')
      .eq('project_id', projectId)
      .gte('created_at', sinceIso) // greater than or equal

    if (error) {
      this.logger.error('Erreur lors de la requête leads KPI', error);
      throw new Error(error.message);
    }

    return data ?? [];
  }

  // Nombre d'agents commerciaux actifs rattachés au projet.
  async countActiveCommerciaux(projectId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('commercial_projects')
      .select('commercial_accounts!inner(is_active)', {
        count: 'exact',
        head: true,
      })
      .eq('project_id', projectId)
      .eq('commercial_accounts.is_active', true);

    if (error) {
      this.logger.error('Erreur lors du comptage des commerciaux', error);
      throw new Error(error.message);
    }

    return count ?? 0;
  }
}
