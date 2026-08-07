import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type {
  FollowUpStatus,
  SaveFollowUpPolicyDto,
} from './dto/follow-up.dto';

export type FollowUpPolicyRecord = {
  id: string;
  project_id: string;
  is_active: boolean;
  approval_required: boolean;
  send_time: string;
  timezone: string;
  updated_at: string;
  follow_up_policy_steps: Array<{
    id: string;
    position: number;
    delay_days: number;
    label: string;
    is_active: boolean;
  }>;
};

type LeadRelation = {
  id: string;
  project_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  lead_status: string;
};

type QuoteRelation = {
  id: string;
  devis_number: string | null;
  devis_status: string;
  qualified_leads: LeadRelation | LeadRelation[] | null;
};

export type FollowUpTaskRecord = {
  id: string;
  project_id: string;
  devis_id: string;
  step_label: string;
  delay_days: number | null;
  scheduled_at: string;
  status: FollowUpStatus;
  sent_at: string | null;
  skipped_at: string | null;
  skip_reason: string | null;
  last_error: string | null;
  attempt_count: number;
  created_at: string;
  updated_at: string;
  devis: QuoteRelation | QuoteRelation[] | null;
};

export type DueTransitionRecord = {
  follow_up_id: string;
  lead_id: string;
  quote_id: string;
};

const TASK_SELECT = `
  id,
  project_id,
  devis_id,
  step_label,
  delay_days,
  scheduled_at,
  status,
  sent_at,
  skipped_at,
  skip_reason,
  last_error,
  attempt_count,
  created_at,
  updated_at,
  devis!inner (
    id,
    devis_number,
    devis_status,
    qualified_leads!inner (
      id,
      project_id,
      full_name,
      email,
      phone,
      lead_status
    )
  )
`;

@Injectable()
export class FollowUpsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findPolicy(projectId: string): Promise<FollowUpPolicyRecord | null> {
    const { data, error } = await this.supabase
      .from('follow_up_policies')
      .select('*, follow_up_policy_steps(*)')
      .eq('project_id', projectId)
      .order('position', {
        referencedTable: 'follow_up_policy_steps',
        ascending: true,
      })
      .maybeSingle();
    if (error) this.fail('charger le plan de relance', error.message);
    return data as FollowUpPolicyRecord | null;
  }

  async replacePolicy(
    projectId: string,
    dto: SaveFollowUpPolicyDto,
    userId: string,
  ): Promise<void> {
    const { error } = await this.supabase.rpc('follow_up_replace_policy', {
      p_project_id: projectId,
      p_is_active: dto.isActive,
      p_send_time: dto.sendTime,
      p_timezone: dto.timezone,
      p_steps: dto.steps.map((step, index) => ({
        position: index + 1,
        delay_days: step.delayDays,
        label: step.label.trim(),
      })),
      p_user_id: userId,
    });
    if (error) this.fail('enregistrer le plan de relance', error.message);
  }

  async refreshQueue(): Promise<DueTransitionRecord[]> {
    const { data, error } = await this.supabase.rpc('follow_up_refresh_queue');
    if (error) this.fail('actualiser la file des relances', error.message);
    return (data ?? []) as DueTransitionRecord[];
  }

  async listTasks(
    projectId: string,
    status?: FollowUpStatus,
  ): Promise<FollowUpTaskRecord[]> {
    let query = this.supabase
      .from('relances')
      .select(TASK_SELECT)
      .eq('project_id', projectId)
      .order('scheduled_at', { ascending: true });
    if (status) query = query.eq('status', status);
    const { data, error } = await query;
    if (error) this.fail('charger la file des relances', error.message);
    return (data ?? []) as unknown as FollowUpTaskRecord[];
  }

  async findTask(id: string): Promise<FollowUpTaskRecord | null> {
    const { data, error } = await this.supabase
      .from('relances')
      .select(TASK_SELECT)
      .eq('id', id)
      .maybeSingle();
    if (error) this.fail('charger la relance', error.message);
    return data as unknown as FollowUpTaskRecord | null;
  }

  async claim(id: string, userId: string): Promise<boolean> {
    const { data, error } = await this.supabase.rpc('follow_up_claim', {
      p_follow_up_id: id,
      p_user_id: userId,
    });
    if (error) this.fail('réserver la relance', error.message);
    return data === true;
  }

  async markSent(
    id: string,
    userId: string,
    subject: string,
    body: string,
  ): Promise<void> {
    const { error } = await this.supabase.rpc('follow_up_mark_sent', {
      p_follow_up_id: id,
      p_user_id: userId,
      p_subject: subject,
      p_body: body,
    });
    if (error) this.fail('finaliser la relance', error.message);
  }

  async releaseClaim(id: string, userId: string, message: string) {
    const { error } = await this.supabase
      .from('relances')
      .update({
        status: 'pending_approval',
        last_error: message.slice(0, 1000),
        validated_by: null,
        validated_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('status', 'sending')
      .eq('validated_by', userId);
    if (error) this.fail('libérer la relance', error.message);
  }

  async postpone(id: string, scheduledAt: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('relances')
      .update({
        status: 'scheduled',
        scheduled_at: scheduledAt,
        validated_by: null,
        validated_at: null,
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .in('status', ['scheduled', 'pending_approval'])
      .select('id')
      .maybeSingle();
    if (error) this.fail('reporter la relance', error.message);
    return Boolean(data);
  }

  async skip(id: string, reason: string): Promise<boolean> {
    const now = new Date().toISOString();
    const { data, error } = await this.supabase
      .from('relances')
      .update({
        status: 'skipped',
        skipped_at: now,
        skip_reason: reason.trim(),
        updated_at: now,
      })
      .eq('id', id)
      .in('status', ['scheduled', 'pending_approval'])
      .select('id')
      .maybeSingle();
    if (error) this.fail('ignorer la relance', error.message);
    return Boolean(data);
  }

  requireQuote(task: FollowUpTaskRecord): {
    quote: QuoteRelation;
    lead: LeadRelation;
  } {
    const quote = Array.isArray(task.devis) ? task.devis[0] : task.devis;
    const leadRelation = quote?.qualified_leads;
    const lead = Array.isArray(leadRelation) ? leadRelation[0] : leadRelation;
    if (!quote || !lead) {
      throw new NotFoundException(
        'Le devis ou le lead de la relance est introuvable.',
      );
    }
    return { quote, lead };
  }

  conflict(message: string): never {
    throw new ConflictException(message);
  }

  private fail(action: string, details: string): never {
    throw new InternalServerErrorException(
      `Impossible de ${action}. ${details}`,
    );
  }
}
