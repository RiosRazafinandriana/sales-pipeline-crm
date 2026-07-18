import { Inject, Injectable } from "node_modules/@nestjs/common";
import { SUPABASE_CLIENT } from "src/config/supabase.providers";
import { SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class QualifiedLeadsRepository{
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
            console.error('Erreur lors de la requête', error);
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
            console.error('Erreur lors de la requête', error);
            throw new Error(error.message);
        }

        return count
    }
}