import { Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import type { ProjectRecord } from './dto/project.dto';

@Injectable()
export class ProjectsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findActiveByAccountId(accountId: string): Promise<ProjectRecord[]> {
    const { data, error } = await this.supabase
      .from('projects')
      .select(
        'id, account_id, project_name, project_slug, status, calling_mode',
      )
      .eq('account_id', accountId)
      .eq('status', 'active')
      .order('project_name', { ascending: true });

    if (error) {
      throw new Error(
        `[ProjectsRepository] findActiveByAccountId: ${error.message}`,
      );
    }

    return data ?? [];
  }

  async findActiveByCommercialId(
    commercialId: string,
  ): Promise<ProjectRecord[]> {
    const { data, error } = await this.supabase
      .from('commercial_projects')
      .select(
        'projects!inner(id, account_id, project_name, project_slug, status, calling_mode)',
      )
      .eq('commercial_id', commercialId)
      .eq('projects.status', 'active');

    if (error) {
      throw new Error(
        `[ProjectsRepository] findActiveByCommercialId: ${error.message}`,
      );
    }

    return (data ?? []).flatMap((assignment) => {
      const relation = assignment.projects;
      const project = Array.isArray(relation) ? relation[0] : relation;
      return project ? [project] : [];
    });
  }

  async findAccessibleById(
    userId: string,
    projectId: string,
  ): Promise<ProjectRecord | null> {
    const [ownedProject, assignment] = await Promise.all([
      this.supabase
        .from('projects')
        .select(
          'id, account_id, project_name, project_slug, status, calling_mode',
        )
        .eq('id', projectId)
        .eq('account_id', userId)
        .eq('status', 'active')
        .maybeSingle(),
      this.supabase
        .from('commercial_projects')
        .select(
          'projects!inner(id, account_id, project_name, project_slug, status, calling_mode)',
        )
        .eq('commercial_id', userId)
        .eq('project_id', projectId)
        .eq('projects.status', 'active')
        .maybeSingle(),
    ]);

    if (ownedProject.error) {
      throw new Error(
        `[ProjectsRepository] findAccessibleById(owner): ${ownedProject.error.message}`,
      );
    }
    if (assignment.error) {
      throw new Error(
        `[ProjectsRepository] findAccessibleById(commercial): ${assignment.error.message}`,
      );
    }

    if (ownedProject.data) {
      return ownedProject.data;
    }

    const relation = assignment.data?.projects;
    const project = Array.isArray(relation) ? relation[0] : relation;
    return project ?? null;
  }

  async findOwnedById(
    accountId: string,
    projectId: string,
  ): Promise<ProjectRecord | null> {
    const { data, error } = await this.supabase
      .from('projects')
      .select(
        'id, account_id, project_name, project_slug, status, calling_mode',
      )
      .eq('id', projectId)
      .eq('account_id', accountId)
      .eq('status', 'active')
      .maybeSingle();

    if (error) {
      throw new Error(`[ProjectsRepository] findOwnedById: ${error.message}`);
    }

    return data;
  }

  async updateCallingMode(
    projectId: string,
    callingMode: 'fake_softphone' | 'browser_recording',
  ): Promise<ProjectRecord> {
    const { data, error } = await this.supabase
      .from('projects')
      .update({ calling_mode: callingMode })
      .eq('id', projectId)
      .select(
        'id, account_id, project_name, project_slug, status, calling_mode',
      )
      .single();

    if (error) {
      throw new Error(
        `[ProjectsRepository] updateCallingMode: ${error.message}`,
      );
    }
    return data;
  }
}
