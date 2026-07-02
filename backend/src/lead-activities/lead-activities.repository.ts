import { Inject, Injectable } from "node_modules/@nestjs/common";
import { SUPABASE_CLIENT } from "src/config/supabase.providers";
import { SupabaseClient } from '@supabase/supabase-js';
import { LeadActivitiesPeriod } from "./lead-activities.service";

@Injectable()
export class LeadActivitiesRepository {
    constructor(
        @Inject(SUPABASE_CLIENT)
            private readonly supabase: SupabaseClient,
    ) {}

    async getLeadActivitiesCountPerType (period: LeadActivitiesPeriod){
        const query = this.supabase
            .rpc('get_lead_activities_stats', { periode: period })

        const { data, error } = await query

        if (error) {
            throw new Error(`[Repository Error] ${error.message}`);
        }

        return data 
    }
}