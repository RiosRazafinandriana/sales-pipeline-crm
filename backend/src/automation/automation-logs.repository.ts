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

  /**
   * Récupère les logs bruts sur une période. Si `projectId` est fourni,
   * on filtre les logs pour ne garder que ceux dont le scénario appartient
   * au projet (join via table make_automations).
   */
  async getRawLogsByRange(
    startDate: string,
    endDate: string,
    projectId?: string,
  ) {
    // Si un projectId est fourni, récupérer les scenario_id associés
    if (projectId) {
      const { data: scenarios, error: scenariosError } = await this.supabase
        .from('make_automations')
        .select('scenario_id')
        .eq('project_id', projectId);

      if (scenariosError) {
        throw new Error(
          `[Repo Logs] Échec de la récupération des automatisations du projet : ${scenariosError.message}`,
        );
      }

      const scenarioIds = (scenarios || []).map((s: any) =>
        String(s.scenario_id),
      );

      if (scenarioIds.length === 0) {
        return [];
      }

      const { data, error } = await this.supabase
        .from('automation_logs')
        .select(
          'scenario_name, status_code, operations_consumed, duration_ms, timestamp_utc',
        )
        .in('scenario_id', scenarioIds)
        .gte('timestamp_utc', startDate)
        .lte('timestamp_utc', endDate)
        .order('timestamp_utc', { ascending: true });

      if (error) {
        throw new Error(
          `[Repo Logs] Échec de la récupération des métriques filtrées par projet : ${error.message}`,
        );
      }

      return data || [];
    }

    // Comportement par défaut : pas de filtre par projet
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

  async getScenariosForProject(projectId: string) {
    const { data, error } = await this.supabase
      .from('make_automations')
      .select('scenario_id, name')
      .eq('project_id', projectId)
      .eq('is_active', true);

    if (error) {
      throw new Error(
        `[Repo Logs] Échec de la récupération des scénarios pour le projet : ${error.message}`,
      );
    }

    return (data || []).map((r: any) => ({
      id: Number(r.scenario_id) || r.scenario_id,
      name: r.name,
    }));
  }
}
