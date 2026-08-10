import { Inject, Injectable, Logger } from "@nestjs/common";
import { SUPABASE_CLIENT } from "src/config/supabase.providers";
import { SupabaseClient } from '@supabase/supabase-js';
import { Column } from "src/domain";

@Injectable()
export class QualifiedLeadsRepository{
    private readonly logger = new Logger(QualifiedLeadsRepository.name);

    constructor(
        @Inject (SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
    ){}

    async getQualifiedLeadsForDashboard(
        projectId: string,
        offset: number,
        limit: number,
        search?: string,
    ) {
        let query = this.supabase
            .from('qualified_leads')
            .select(`
                full_name,
                email,
                scoring,
                qualification_lead,
                lead_status,
                source,
                devis (
                id,
                amount_ttc,
                devise
                )
            `, { count: 'exact' })
            .eq('project_id', projectId)
            .neq('lead_status', Column.PERDU)

        if (search) {
            const cleanSearch = search.trim().replace(/[,()]/g, ' ');
            if (cleanSearch) {
                query = query.or(
                    `full_name.ilike.%${cleanSearch}%,email.ilike.%${cleanSearch}%`,
                )
            }
        }

        const { data, error, count } = await query
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        if (error) {
            this.logger.error('Erreur lors de la requête', error);
            throw new Error(error.message);
        }

        return { data: data ?? [], total: count ?? 0 }
    }
}