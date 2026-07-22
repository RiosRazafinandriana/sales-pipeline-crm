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
      .select('id, account_id, project_name, project_slug, status')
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
        'projects!inner(id, account_id, project_name, project_slug, status)',
      )
      .eq('commercial_id', commercialId)
      .eq('projects.status', 'active');

    if (error) {
      throw new Error(
        `[ProjectsRepository] findActiveByCommercialId: ${error.message}`,
      );
    }

    return (data ?? [])
      .flatMap((assignment) => {
        const relation = assignment.projects;
        const project = Array.isArray(relation) ? relation[0] : relation;
        return project ? [project as ProjectRecord] : [];
      })
      .sort((left, right) =>
        left.project_name.localeCompare(right.project_name, 'fr'),
      );
  }
}
