import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

@Injectable()
export class AutomationLogsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async upsertLogs(logs: any[]) {
    const { error } = await this.supabase
      .from('automation_logs')
      .upsert(logs, { onConflict: 'imt_id' });

    if (error) {
      throw new Error(`[Repo Logs] Échec de l'upsert : ${error.message}`);
    }
  }

  async getRawLogsByRange(startDate: string, endDate: string) {
    const { data, error } = await this.supabase
      .from('automation_logs')
      .select(
        'scenario_name, status_code, operations_consumed, duration_ms, timestamp_utc',
      )
      .gte('timestamp_utc', startDate)
      .lte('timestamp_utc', endDate)
      .order('timestamp_utc', { ascending: true });

    if (error) {
      throw new Error(
        `[Repo Logs] Échec de la récupération des métriques : ${error.message}`,
      );
    }

    return data || [];
  }
}
