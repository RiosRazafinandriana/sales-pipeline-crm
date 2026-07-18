import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import { LeadsFilters } from './interfaces/leads-filter.interface';

@Injectable()
export class LeadsCvQualifierRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findLeadsCvQualifier(
    offset: number,
    limit: number,
    filters: LeadsFilters,
  ) {
    const isFilteringStatus =
      (filters.devisStatus && filters.devisStatus !== 'null') ||
      (filters.minPrice !== undefined && filters.minPrice !== null) ||
      (filters.maxPrice !== undefined && filters.maxPrice !== null);

    const joinRelation = isFilteringStatus
      ? 'devis_envoyer_cv!fk_devis_to_lead!inner'
      : 'devis_envoyer_cv!fk_devis_to_lead';

    let query = this.supabase.from('Leads_qualifier_cv').select(
      `
        *,
        ${joinRelation} (
          devis_status,
          montant_devis_ttc
        )`,
      { count: 'exact' },
    );

    query = query.or('devis_status.neq.KO,devis_status.is.null', {
      foreignTable: 'devis_envoyer_cv',
    });

    if (filters.search) {
      const cleanSearch = filters.search.trim();
      query = query.or(
        `full_name.ilike.%${cleanSearch}%,email.ilike.%${cleanSearch}%`,
      );
    }

    if (filters.devisStatus) {
      if (filters.devisStatus === 'null') {
        query = query.is('devis_envoyer_cv', null);
      } else {
        query = query.eq('devis_envoyer_cv.devis_status', filters.devisStatus);
      }
    }

    if (filters.minPrice !== undefined && filters.minPrice !== null) {
      query = query.gte('devis_envoyer_cv.montant_devis_ttc', filters.minPrice);
    }

    if (filters.maxPrice !== undefined && filters.maxPrice !== null) {
      query = query.lte('devis_envoyer_cv.montant_devis_ttc', filters.maxPrice);
    }

    const { data, error, count } = await query.range(
      offset,
      offset + limit - 1,
    );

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
