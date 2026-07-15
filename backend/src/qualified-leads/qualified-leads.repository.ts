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
}