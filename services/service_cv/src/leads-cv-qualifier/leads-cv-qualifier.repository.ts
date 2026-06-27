import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

@Injectable()
export class LeadsCvQualifierRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findLeadsCvQualifier(offset: number, limit: number) {
    const { data, error, count } = await this.supabase
      .from('Leads_qualifier_cv')
      .select(
        `
        *,
        devis_envoyer_cv!fk_devis_to_lead (
          devis_status,
          montant_devis_ttc
        )
      `,
        { count: 'exact' },
      )
      .not('devis_envoyer_cv.devis_status', 'in', '("KO")')
      .range(offset, offset + limit - 1);

    if (error) {
      throw new Error(`[Repository Error] ${error.message}`);
    }

    return { data, total: count || 0 };
  }

  async findNewLeadsCvQualifier(isoDate: string) {
    const { count, error } = await this.supabase
      .from('leads_cv_brute')
      .select('id', { count: 'exact', head: true })
      .gte('created_time', isoDate);

    if (error) {
      throw new Error(`[Repository Error] ${error.message}`);
    }

    return count || 0;
  }

  async getNewLeadsHistoryLast12Months() {
    const dateLimit = new Date();
    dateLimit.setMonth(dateLimit.getMonth() - 11);
    dateLimit.setDate(1);
    dateLimit.setHours(0, 0, 0, 0);

    const { data, error } = await this.supabase
      .from('leads_cv_brute')
      .select('created_time')
      .gte('created_time', dateLimit.toISOString())
      .order('created_time', { ascending: true });

    if (error) {
      throw new Error(`[Repository Error] ${error.message}`);
    }

    return data || [];
  }
}
