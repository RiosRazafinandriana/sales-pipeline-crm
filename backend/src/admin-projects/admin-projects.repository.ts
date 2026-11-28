import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectCustomFields } from '../common/project-custom-fields';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

export type AdminProjectRecord = {
  id: string;
  account_id: string;
  project_name: string;
  project_slug: string;
  status: 'active' | 'archived';
  calling_mode: 'fake_softphone' | 'browser_recording';
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type AdminProjectDetailRecord = AdminProjectRecord & {
  custom_fields: unknown;
};

export type ProjectAccountRecord = {
  id: string;
  account_name: string;
  is_active: boolean | null;
};

export type AssignedCommercialRecord = {
  commercial_id: string;
  project_id: string;
};

export type CommercialRecord = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean | null;
};

export type ProjectCommercialOptionRecord = CommercialRecord & {
  account_id: string | null;
  users: { email: string } | { email: string }[] | null;
};

const UNIQUE_VIOLATION = '23505';

const PROJECT_SELECT =
  'id, account_id, project_name, project_slug, status, calling_mode, created_at, updated_at, archived_at';
const PROJECT_DETAIL_SELECT = `${PROJECT_SELECT}, custom_fields`;

@Injectable()
export class AdminProjectsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async listProjects(): Promise<AdminProjectRecord[]> {
    const { data, error } = await this.supabase
      .from('projects')
      .select(PROJECT_SELECT)
      .order('created_at', { ascending: false });
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les projets.',
      );
    return data ?? [];
  }

  async findProject(id: string): Promise<AdminProjectDetailRecord | null> {
    const { data, error } = await this.supabase
      .from('projects')
      .select(PROJECT_DETAIL_SELECT)
      .eq('id', id)
      .maybeSingle();
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger le projet.',
      );
    return data;
  }

  async listAccounts(): Promise<ProjectAccountRecord[]> {
    const { data, error } = await this.supabase
      .from('client_accounts')
      .select('id, account_name, is_active')
      .order('account_name');
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les clients.',
      );
    return data ?? [];
  }

  async findAccount(id: string): Promise<ProjectAccountRecord | null> {
    const { data, error } = await this.supabase
      .from('client_accounts')
      .select('id, account_name, is_active')
      .eq('id', id)
      .maybeSingle();
    if (error)
      throw new InternalServerErrorException(
        'Impossible de vérifier le client.',
      );
    return data;
  }

  async listAssignments(
    projectIds?: string[],
  ): Promise<AssignedCommercialRecord[]> {
    if (projectIds?.length === 0) return [];
    let query = this.supabase
      .from('commercial_projects')
      .select('commercial_id, project_id');
    if (projectIds) query = query.in('project_id', projectIds);
    const { data, error } = await query;
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les affectations.',
      );
    return data ?? [];
  }

  async listCommercials(ids: string[]): Promise<CommercialRecord[]> {
    if (ids.length === 0) return [];
    const { data, error } = await this.supabase
      .from('commercial_accounts')
      .select('id, first_name, last_name, is_active')
      .in('id', ids);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les commerciaux.',
      );
    return data ?? [];
  }

  async listCommercialsByAccount(
    accountId: string,
  ): Promise<ProjectCommercialOptionRecord[]> {
    const { data, error } = await this.supabase
      .from('commercial_accounts')
      .select(
        'id, account_id, first_name, last_name, is_active, users!inner ( email )',
      )
      .eq('account_id', accountId)
      .order('is_active', { ascending: false })
      .order('last_name')
      .order('first_name');
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les commerciaux du projet.',
      );
    return data ?? [];
  }

  async listProjectCommercialIds(projectId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('commercial_projects')
      .select('commercial_id')
      .eq('project_id', projectId);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les affectations du projet.',
      );
    return (data ?? []).map((row) => row.commercial_id as string);
  }

  async removeProjectAssignments(
    projectId: string,
    commercialIds: string[],
  ): Promise<void> {
    if (commercialIds.length === 0) return;
    const { error } = await this.supabase
      .from('commercial_projects')
      .delete()
      .eq('project_id', projectId)
      .in('commercial_id', commercialIds);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de retirer les commerciaux du projet.',
      );
  }

  async addProjectAssignments(
    projectId: string,
    commercialIds: string[],
  ): Promise<void> {
    if (commercialIds.length === 0) return;
    const { error } = await this.supabase.from('commercial_projects').insert(
      commercialIds.map((commercialId) => ({
        project_id: projectId,
        commercial_id: commercialId,
      })),
    );
    if (error && error.code !== UNIQUE_VIOLATION)
      throw new InternalServerErrorException(
        "Impossible d'affecter les commerciaux au projet.",
      );
  }

  async create(input: {
    account_id: string;
    project_name: string;
    project_slug: string;
    calling_mode: 'fake_softphone' | 'browser_recording';
    status: 'active';
    custom_fields: ProjectCustomFields;
  }): Promise<AdminProjectDetailRecord> {
    const { data, error } = await this.supabase
      .from('projects')
      .insert(input)
      .select(PROJECT_DETAIL_SELECT)
      .single();
    if (error?.code === '23505')
      throw new ConflictException('Ce slug est déjà utilisé.');
    if (error || !data)
      throw new InternalServerErrorException('Impossible de créer le projet.');
    return data;
  }

  async update(
    id: string,
    input: {
      project_name?: string;
      calling_mode?: 'fake_softphone' | 'browser_recording';
      custom_fields?: Record<string, unknown>;
      status?: 'active' | 'archived';
      archived_at?: string | null;
      updated_at: string;
    },
  ): Promise<AdminProjectRecord> {
    const { data, error } = await this.supabase
      .from('projects')
      .update(input)
      .eq('id', id)
      .select(PROJECT_SELECT)
      .single();
    if (error)
      throw new InternalServerErrorException(
        'Impossible de modifier le projet.',
      );
    return data;
  }

  async hasCustomFieldValues(projectId: string, key: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('qualified_leads')
      .select('id')
      .eq('project_id', projectId)
      .not(`custom_fields_value->>${key}`, 'is', null)
      .limit(1);
    if (error)
      throw new InternalServerErrorException(
        "Impossible de vérifier l'utilisation du champ personnalisé.",
      );
    return Boolean(data?.length);
  }

  async countQualifiedLeads(projectId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('qualified_leads')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', projectId);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de compter les leads.',
      );
    return count ?? 0;
  }

  async countQuotes(projectId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('devis')
      .select('id, qualified_leads!inner(project_id)', {
        count: 'exact',
        head: true,
      })
      .eq('qualified_leads.project_id', projectId);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de compter les devis.',
      );
    return count ?? 0;
  }

  async countAppointments(projectId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', projectId);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de compter les rendez-vous.',
      );
    return count ?? 0;
  }

  async countPendingFollowUps(projectId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from('relances')
      .select('id', { count: 'exact', head: true })
      .eq('project_id', projectId)
      .in('status', ['scheduled', 'pending_approval', 'sending']);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de compter les relances.',
      );
    return count ?? 0;
  }
}
