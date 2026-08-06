import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type { UpsertMailTemplateDto } from './dto/mail-template.dto';
import type { MailTemplateVariableDefinition } from './mail-template-variable.types';

export interface MailTemplateRecord {
  id: string;
  project_id: string;
  template_kind: 'quote' | 'followup';
  name: string;
  subject: string;
  html_content: string;
  text_content: string | null;
  variable_definitions: MailTemplateVariableDefinition[] | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

@Injectable()
export class MailTemplateRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findByProjectAndKind(
    projectId: string,
    kind: 'quote' | 'followup',
  ): Promise<MailTemplateRecord | null> {
    const { data, error } = await this.supabase
      .from('mail_templates')
      .select('*')
      .eq('project_id', projectId)
      .eq('template_kind', kind)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        `Impossible de charger le template e-mail: ${error.message}`,
      );
    }

    return data as MailTemplateRecord | null;
  }

  async upsert(
    projectId: string,
    kind: 'quote' | 'followup',
    dto: UpsertMailTemplateDto,
    userId: string,
  ): Promise<MailTemplateRecord> {
    const { data, error } = await this.supabase
      .from('mail_templates')
      .upsert(
        {
          project_id: projectId,
          template_kind: kind,
          name: dto.name.trim(),
          subject: dto.subject.trim(),
          html_content: dto.htmlContent,
          text_content: dto.textContent?.trim() || null,
          variable_definitions: dto.variables ?? [],
          updated_by: userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'project_id,template_kind' },
      )
      .select('*')
      .single();

    if (error) {
      throw new InternalServerErrorException(
        `Impossible de sauvegarder le template e-mail: ${error.message}`,
      );
    }

    return data as MailTemplateRecord;
  }
}
