import { Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type { LeadQualification } from './lead-qualification';

export type LeadIngestionProject = {
  id: string;
  customFields: Record<string, unknown>;
};

export type CapturedLeadInput = {
  projectId: string;
  source: string;
  fullName: string;
  phone: string;
  email: string;
  scoring: number;
  qualificationLead: LeadQualification;
  customFields: Record<string, string | number | boolean>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;

  const prototype = Reflect.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

@Injectable()
export class LeadCaptureRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findActiveProjectBySlug(
    slug: string,
  ): Promise<LeadIngestionProject | null> {
    const { data, error } = await this.supabase
      .from('projects')
      .select('id, custom_fields')
      .eq('project_slug', slug)
      .eq('status', 'active')
      .maybeSingle();

    if (error) {
      throw new Error(
        `[LeadCaptureRepository] findActiveProjectBySlug: ${error.message}`,
      );
    }

    const project = data as { id?: unknown; custom_fields?: unknown } | null;
    if (!project || typeof project.id !== 'string') return null;

    if (
      project.custom_fields !== null &&
      project.custom_fields !== undefined &&
      !isRecord(project.custom_fields)
    ) {
      throw new Error(
        '[LeadCaptureRepository] La configuration custom_fields du projet est invalide.',
      );
    }

    return {
      id: project.id,
      customFields: project.custom_fields ?? {},
    };
  }

  async create(input: CapturedLeadInput): Promise<string> {
    const { data, error } = await this.supabase
      .from('qualified_leads')
      .insert({
        project_id: input.projectId,
        source: input.source,
        full_name: input.fullName,
        phone: input.phone,
        email: input.email,
        scoring: input.scoring,
        qualification_lead: input.qualificationLead,
        custom_fields_value: input.customFields,
      })
      .select('id')
      .single();

    if (error) {
      throw new Error(`[LeadCaptureRepository] create: ${error.message}`);
    }

    const lead = data as { id?: unknown } | null;
    if (!lead || typeof lead.id !== 'string') {
      throw new Error(
        "[LeadCaptureRepository] L'insertion n'a pas retourné l'identifiant du lead.",
      );
    }

    return lead.id;
  }
}
