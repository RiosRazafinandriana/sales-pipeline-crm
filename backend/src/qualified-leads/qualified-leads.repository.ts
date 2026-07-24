import { Inject, Injectable, Logger } from "@nestjs/common";
import { SUPABASE_CLIENT } from "src/config/supabase.providers";
import { SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class QualifiedLeadsRepository{
    private readonly logger = new Logger(QualifiedLeadsRepository.name);

    constructor(
        @Inject (SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
    ){}

    async getQualifiedLeads() {
        const { data, error } = await this.supabase
            .from('qualified_leads')
            .select(
                `
                    *
                `
            )

        if (error) {
            this.logger.error('Erreur lors de la requête', error);
            throw new Error(error.message);
        }

        return data
    }

    // nouveau leads = moins de 72 heures à partir de la date actuelle
    async countNewQualifiedLeads(){
        const threeDaysAgo = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
        const { count, error } = await this.supabase
            .from('qualified_leads')
            .select('*', { count: 'exact', head: true })
            .gte('created_at', threeDaysAgo)

        if (error) {
            this.logger.error('Erreur lors de la requête', error);
            throw new Error(error.message);
        }

        return count
    }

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