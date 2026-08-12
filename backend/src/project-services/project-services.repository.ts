import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

export type ProjectServiceRecord = {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  unit_price_ht: number | string;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

@Injectable()
export class ProjectServicesRepository {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async list(projectId: string): Promise<ProjectServiceRecord[]> {
    const { data, error } = await this.supabase
      .from('project_services')
      .select('*')
      .eq('project_id', projectId)
      .order('name');

    if (error) throw new InternalServerErrorException('Impossible de charger les prestations.');

    return (data ?? []) as ProjectServiceRecord[];
  }

  async create(projectId: string, input: Record<string, unknown>): Promise<ProjectServiceRecord> {
    const { data, error } = await this.supabase
      .from('project_services')
      .insert({ project_id: projectId, ...input })
      .select('*')
      .single();

    if (error) throw new InternalServerErrorException('Impossible de créer la prestation.');

    return data as ProjectServiceRecord;
  }

  async update(projectId: string, id: string, input: Record<string, unknown>): Promise<ProjectServiceRecord | null> {
    const { data, error } = await this.supabase
      .from('project_services')
      .update(input)
      .eq('project_id', projectId)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (error) throw new InternalServerErrorException('Impossible de modifier la prestation.');

    return data as ProjectServiceRecord | null;
  }

  async remove(projectId: string, id: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('project_services')
      .delete()
      .eq('project_id', projectId)
      .eq('id', id)
      .select('id')
      .maybeSingle();

    if (error) throw new InternalServerErrorException('Impossible de supprimer la prestation.');

    return Boolean(data);
  }
}