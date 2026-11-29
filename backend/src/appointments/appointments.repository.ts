import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type { AppointmentStatus, AppointmentType, Column } from 'src/domain';

export interface AppointmentRecord {
  id: string;
  project_id: string;
  qualified_lead_id: string;
  commercial_id: string | null;
  appointment_type: AppointmentType;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  timezone: string;
  location: string | null;
  meeting_url: string | null;
  status: AppointmentStatus;
  external_provider: 'google' | null;
  external_calendar_id: string | null;
  external_event_id: string | null;
  external_html_link: string | null;
  sync_status: 'not_synced' | 'pending' | 'synced' | 'error';
  sync_error: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  qualified_leads?:
    | { full_name: string | null; email: string | null; phone: string | null }
    | Array<{
        full_name: string | null;
        email: string | null;
        phone: string | null;
      }>;
}

type QueryResult<T> = { data: T; error: PostgrestError | null };

@Injectable()
export class AppointmentsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async create(
    parameters: Record<string, unknown>,
  ): Promise<AppointmentRecord> {
    return this.rpc('appointment_create', parameters);
  }

  async findLeadStatus(
    projectId: string,
    leadId: string,
  ): Promise<Column | null> {
    const rawResult: unknown = await this.supabase
      .from('qualified_leads')
      .select('lead_status')
      .eq('id', leadId)
      .eq('project_id', projectId)
      .maybeSingle();
    const { data, error } = rawResult as QueryResult<{
      lead_status: Column;
    } | null>;
    if (error) throw new InternalServerErrorException(error.message);
    return data?.lead_status ?? null;
  }

  async update(
    parameters: Record<string, unknown>,
  ): Promise<AppointmentRecord> {
    return this.rpc('appointment_update', parameters);
  }

  async setStatus(
    parameters: Record<string, unknown>,
  ): Promise<AppointmentRecord> {
    return this.rpc('appointment_set_status', parameters);
  }

  async findById(id: string): Promise<AppointmentRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('appointments')
      .select('*, qualified_leads(full_name,email,phone)')
      .eq('id', id)
      .maybeSingle();
    const { data, error } = rawResult as QueryResult<AppointmentRecord | null>;
    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }

  async list(
    projectId: string,
    from: string,
    to: string,
  ): Promise<AppointmentRecord[]> {
    const rawResult: unknown = await this.supabase
      .from('appointments')
      .select('*, qualified_leads(full_name,email,phone)')
      .eq('project_id', projectId)
      .lt('start_at', to)
      .gt('end_at', from)
      .order('start_at', { ascending: true });
    const { data, error } = rawResult as QueryResult<
      AppointmentRecord[] | null
    >;
    if (error) throw new InternalServerErrorException(error.message);
    return data ?? [];
  }

  async updateGoogleSync(
    id: string,
    values: Partial<AppointmentRecord>,
  ): Promise<AppointmentRecord> {
    const rawResult: unknown = await this.supabase
      .from('appointments')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*, qualified_leads(full_name,email,phone)')
      .single();
    const { data, error } = rawResult as QueryResult<AppointmentRecord>;
    if (error) throw new InternalServerErrorException(error.message);
    return data;
  }

  private async rpc(
    name: string,
    parameters: Record<string, unknown>,
  ): Promise<AppointmentRecord> {
    const rawResult: unknown = await this.supabase.rpc(name, parameters);

    const { data, error } = rawResult as QueryResult<AppointmentRecord>;

    if (error?.code === 'P0002') throw new NotFoundException(error.message);

    if (error?.code === 'P0003') throw new ConflictException(error.message);

    if (error) throw new InternalServerErrorException(error.message);

    return data;
  }
}
