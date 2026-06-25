import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

@Injectable()
export class DevisRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async getCaPotentielTotal() {
    const { data, error } = await this.supabase
      .from('devis_envoyer_cv')
      .select('montant_devis_ttc');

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
}
