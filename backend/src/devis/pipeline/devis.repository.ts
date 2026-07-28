import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

@Injectable()
export class DevisRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async getCaPotentielTotal() {
    const { data, error } = await this.supabase
      .from('devis_envoyer_cv')
      .select('montant_devis_ttc')
      .neq('devis_status', 'KO');

    if (error) {
      throw new Error(
        `[Repository Error] Impossible de calculer le CA potentiel : ${error.message}`,
      );
    }

    const totalCaPotentiel = data.reduce((acc, row) => {
      return acc + Number(row.montant_devis_ttc || 0);
    }, 0);

    return totalCaPotentiel;
  }

  async findAllDevis() {
    const { data, error } = await this.supabase
      .from('devis_envoyer_cv')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw new Error(`[Repo] Erreur liste devis : ${error.message}`);
    return data;
  }

  async getDevisStatsRaw() {
    const { data, error } = await this.supabase
      .from('devis_envoyer_cv')
      .select('devis_status, montant_devis_ttc');

    if (error)
      throw new Error(`[Repo] Erreur calcul stats devis : ${error.message}`);
    return data;
  }

  async getCaHistoryLast12Months() {
    const dateLimit = new Date();
    dateLimit.setMonth(dateLimit.getMonth() - 11);
    dateLimit.setDate(1);
    dateLimit.setHours(0, 0, 0, 0);

    const { data, error } = await this.supabase
      .from('devis_envoyer_cv')
      .select('created_at, montant_devis_ttc, devis_status')
      .neq('devis_status', 'KO')
      .gte('created_at', dateLimit.toISOString())
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(`[Repo] Erreur historique CA : ${error.message}`);
    }
    return data;
  }

  // CREATE OR REPLACE VIEW v_stats_devis_par_statut AS
  // WITH devis_avec_statut AS (
  //     SELECT
  //         d.id_devis,
  //         CASE
  //             WHEN d.status_validation_j1 = 'a valider' THEN 'En attente de relance'
  //             WHEN d.status_validation_j3 = 'a valider' THEN 'En attente de relance'
  //             WHEN d.status_validation_j7 = 'a valider' THEN 'En attente de relance'
  //             WHEN lqc.qualification_lead = 'chaud' THEN 'Chaud'
  //             WHEN lqc.qualification_lead = 'tiede' THEN 'Tiede'
  //             WHEN lqc.qualification_lead = 'froid' THEN 'Froid'
  //             ELSE 'Indéterminé'
  //         END AS statut
  //     FROM devis_envoyer_cv AS d
  //     JOIN "Leads_qualifier_cv" AS lqc ON d.lead_id = lqc.id
  //     WHERE d.devis_status = 'en attente de reponse'
  // )
  // SELECT
  //     statut,
  //     COUNT(*)::int AS nb_statut
  // FROM
  //     devis_avec_statut
  // GROUP BY
  //     statut;

  // Devis du projet (hors refusés) avec la qualification du lead associé.
  // `devis` n'a pas de project_id : on filtre via la jointure qualified_leads.
  async getPipelineRawForProject(
    projectId: string,
  ): Promise<{ qualification_lead: string | null; devis_status: string | null }[]> {
    const { data, error } = await this.supabase
      .from('devis')
      .select(
        `
          devis_status,
          qualified_leads!inner (
            project_id,
            qualification_lead
          )
        `,
      )
      .eq('qualified_leads.project_id', projectId)
      .neq('devis_status', 'refusé');

    if (error) {
      throw new Error(`[Repo] Erreur pipeline devis : ${error.message}`);
    }

    // On remonte la qualification et le statut du devis, l'agrégation se fait
    // au service.
    return (data ?? []).map((row) => {
      const lead = Array.isArray(row.qualified_leads)
        ? row.qualified_leads[0]
        : row.qualified_leads;
      return {
        qualification_lead: lead?.qualification_lead ?? null,
        devis_status: row.devis_status ?? null,
      };
    });
  }

  async getStatsParStatus(): Promise<{ statut: string; nb_statut: number }[]> {
    const { data, error } = await this.supabase
      .from('v_stats_devis_par_statut')
      .select('statut, nb_statut')
      .order('nb_statut', { ascending: false });

    if (error) throw new Error(`[Repo] Erreur stats devis : ${error.message}`);
    return data || [];
  }
}
