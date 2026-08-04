import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

/**
 * Une journée d'un scénario dépasse rarement quelques centaines d'exécutions.
 * La borne existe pour empêcher une requête aberrante de tout ramener, pas
 * pour paginer : au-delà, c'est le découpage par journée qui serait à revoir.
 */
const DAY_LOGS_LIMIT = 20_000;

/** Identité d'une automatisation, telle que stockée dans `make_automations`. */
export type AutomationRecord = {
  scenario_id: string;
  name: string;
  description: string | null;
  is_active: boolean | null;
};

/**
 * Colonnes nullables en base : `status_code`, `duration_ms` et
 * `operations_consumed` peuvent manquer sur une exécution que Make n'a pas
 * documentée. Les agrégats doivent donc les traiter, pas les supposer.
 */
export type AutomationLogRow = {
  timestamp_utc: string;
  status_code: number | null;
  duration_ms: number | null;
  operations_consumed: number | null;
};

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

  /**
   * Résout un scénario DANS un projet donné. Filtrer sur les deux colonnes est
   * la garde d'isolation tenant : `automation_logs` ne porte pas de
   * `project_id`, c'est donc cette lecture qui décide si l'appelant a le droit
   * de voir les logs du scénario.
   */
  async getAutomationByScenarioId(
    scenarioId: string,
    projectId: string,
  ): Promise<AutomationRecord | null> {
    const { data, error } = await this.supabase
      .from('make_automations')
      .select('scenario_id, name, description, is_active')
      .eq('scenario_id', scenarioId)
      .eq('project_id', projectId)
      .maybeSingle();

    if (error) {
      throw new Error(
        `[Repo Logs] Échec de la récupération de l'automatisation : ${error.message}`,
      );
    }

    return data ?? null;
  }

  /** Automatisations d'un projet, pour la liste du portail client. */
  async getAutomationsForProject(
    projectId: string,
  ): Promise<AutomationRecord[]> {
    const { data, error } = await this.supabase
      .from('make_automations')
      .select('scenario_id, name, description, is_active')
      .eq('project_id', projectId)
      .order('name', { ascending: true });

    if (error) {
      throw new Error(
        `[Repo Logs] Échec de la récupération des automatisations du projet : ${error.message}`,
      );
    }

    return data ?? [];
  }

  /**
   * Logs bruts d'un scénario sur une fenêtre semi-ouverte [startUtc, endUtc[.
   *
   * La borne haute est exclusive : `lte` ferait tomber l'exécution de minuit
   * pile dans les deux journées qui l'encadrent.
   *
   * La limite est explicite. Sans elle, supabase-js plafonne silencieusement à
   * 1000 lignes et les totaux seraient faux sans le moindre signal.
   */
  async getLogsForScenarioBetween(
    scenarioId: string,
    startUtc: string,
    endUtc: string,
  ): Promise<AutomationLogRow[]> {
    const { data, error } = await this.supabase
      .from('automation_logs')
      .select('timestamp_utc, status_code, duration_ms, operations_consumed')
      .eq('scenario_id', scenarioId)
      .gte('timestamp_utc', startUtc)
      .lt('timestamp_utc', endUtc)
      .order('timestamp_utc', { ascending: true })
      .range(0, DAY_LOGS_LIMIT - 1);

    if (error) {
      throw new Error(
        `[Repo Logs] Échec de la récupération des logs du scénario : ${error.message}`,
      );
    }

    return data ?? [];
  }

  /**
   * Instant de la dernière écriture locale pour ce scénario. Sert à afficher
   * l'âge des chiffres : la synchronisation Make étant horaire, la page peut
   * avoir jusqu'à une heure de retard et doit pouvoir le dire.
   */
  async getLastSyncedAtForScenario(scenarioId: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .from('automation_logs')
      .select('created_at')
      .eq('scenario_id', scenarioId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<{ created_at: string }>();

    if (error) {
      throw new Error(
        `[Repo Logs] Échec de la récupération de la dernière synchronisation : ${error.message}`,
      );
    }

    return data?.created_at ?? null;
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
