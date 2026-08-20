import { Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import type { UploadedAudioFile } from './uploaded-audio-file.type';

export type CallRecordingRow = {
  id: string;
  project_id: string;
  qualified_lead_id: string;
  commercial_id: string;
  interaction_id: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  duration_seconds: number;
  status: 'pending' | 'uploaded' | 'failed';
  expires_at: string;
  created_at: string;
};

type RepositoryResult<T> = { data: T; error: { message: string } | null };

@Injectable()
export class CallRecordingsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findLead(
    leadId: string,
  ): Promise<{ id: string; project_id: string } | null> {
    const result: unknown = await this.supabase
      .from('qualified_leads')
      .select('id, project_id')
      .eq('id', leadId)
      .maybeSingle();
    const { data, error } = result as RepositoryResult<{
      id: string;
      project_id: string;
    } | null>;
    if (error)
      throw new Error(`[CallRecordingsRepository] findLead: ${error.message}`);
    return data;
  }

  async create(input: {
    project_id: string;
    qualified_lead_id: string;
    commercial_id: string;
  }): Promise<CallRecordingRow> {
    const result: unknown = await this.supabase
      .from('call_recordings')
      .insert(input)
      .select()
      .single();
    const { data, error } = result as RepositoryResult<CallRecordingRow>;
    if (error)
      throw new Error(`[CallRecordingsRepository] create: ${error.message}`);
    return data;
  }

  async findById(id: string): Promise<CallRecordingRow | null> {
    const result: unknown = await this.supabase
      .from('call_recordings')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    const { data, error } = result as RepositoryResult<CallRecordingRow | null>;
    if (error)
      throw new Error(`[CallRecordingsRepository] findById: ${error.message}`);
    return data;
  }

  async markUploaded(
    id: string,
    values: Pick<
      CallRecordingRow,
      'storage_path' | 'mime_type' | 'size_bytes' | 'duration_seconds'
    >,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('call_recordings')
      .update({
        ...values,
        status: 'uploaded',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error)
      throw new Error(
        `[CallRecordingsRepository] markUploaded: ${error.message}`,
      );
  }

  async markFailed(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('call_recordings')
      .update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error)
      throw new Error(
        `[CallRecordingsRepository] markFailed: ${error.message}`,
      );
  }

  async attach(id: string, interactionId: string): Promise<void> {
    const { error } = await this.supabase
      .from('call_recordings')
      .update({
        interaction_id: interactionId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error)
      throw new Error(`[CallRecordingsRepository] attach: ${error.message}`);
  }

  async interactionBelongsToLead(
    interactionId: string,
    leadId: string,
  ): Promise<boolean> {
    const result: unknown = await this.supabase
      .from('interactions')
      .select('id')
      .eq('id', interactionId)
      .eq('qualified_lead_id', leadId)
      .maybeSingle();
    const { data, error } = result as RepositoryResult<{ id: string } | null>;
    if (error)
      throw new Error(
        `[CallRecordingsRepository] interactionBelongsToLead: ${error.message}`,
      );
    return Boolean(data);
  }

  async findSessionCall(session: CallRecordingRow): Promise<string | null> {
    const result: unknown = await this.supabase
      .from('interactions')
      .select('id')
      .eq('qualified_lead_id', session.qualified_lead_id)
      .eq('commercial_id', session.commercial_id)
      .eq('type', 'appel')
      .gte('created_at', session.created_at)
      .order('created_at', { ascending: true })
      .limit(2);
    const { data, error } = result as RepositoryResult<Array<{
      id: string;
    }> | null>;
    if (error)
      throw new Error(
        `[CallRecordingsRepository] findSessionCall: ${error.message}`,
      );
    return data?.length === 1 ? data[0].id : null;
  }

  async listByLead(leadId: string): Promise<CallRecordingRow[]> {
    const { data, error } = await this.supabase
      .from('call_recordings')
      .select('*')
      .eq('qualified_lead_id', leadId)
      .eq('status', 'uploaded')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });
    if (error)
      throw new Error(
        `[CallRecordingsRepository] listByLead: ${error.message}`,
      );
    return (data ?? []) as CallRecordingRow[];
  }

  async listExpired(): Promise<CallRecordingRow[]> {
    const { data, error } = await this.supabase
      .from('call_recordings')
      .select('*')
      .lt('expires_at', new Date().toISOString());
    if (error)
      throw new Error(
        `[CallRecordingsRepository] listExpired: ${error.message}`,
      );
    return (data ?? []) as CallRecordingRow[];
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.supabase
      .from('call_recordings')
      .delete()
      .eq('id', id);
    if (error)
      throw new Error(`[CallRecordingsRepository] delete: ${error.message}`);
  }

  async upload(path: string, file: UploadedAudioFile): Promise<void> {
    const { error } = await this.supabase.storage
      .from('call-recordings')
      .upload(path, file.buffer, { contentType: file.mimetype, upsert: true });
    if (error)
      throw new Error(`[CallRecordingsRepository] upload: ${error.message}`);
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.supabase.storage
      .from('call-recordings')
      .remove([path]);
    if (error)
      throw new Error(`[CallRecordingsRepository] remove: ${error.message}`);
  }

  async signedUrl(path: string): Promise<string> {
    const { data, error } = await this.supabase.storage
      .from('call-recordings')
      .createSignedUrl(path, 3600);
    if (error)
      throw new Error(`[CallRecordingsRepository] signedUrl: ${error.message}`);
    return data.signedUrl;
  }
}
