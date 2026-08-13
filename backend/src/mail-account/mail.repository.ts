import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

export const MAIL_ACCOUNT_USAGES = [
  'general',
  'quotes',
  'follow_ups',
  'calendar',
] as const;

export type MailAccountUsage = (typeof MAIL_ACCOUNT_USAGES)[number];

export interface MailAccountRow {
  id: string;
  user_id: string;
  provider: 'GMAIL' | 'OUTLOOK';
  email: string;
  encrypted_refresh_token: string;
  connection_status: 'connected' | 'reconnect_required';
  last_verified_at: string | null;
  last_error: string | null;
  granted_scopes?: string[] | null;
  created_at: string;
  updated_at: string;
}

type MailAccountAssignmentRow = {
  user_id: string;
  usage: MailAccountUsage;
  mail_account_id: string;
};

type ProjectMailAccountAssignmentRow = {
  project_id: string;
  usage: MailAccountUsage;
  mail_account_id: string;
};

const ACCOUNT_SELECT =
  'id,user_id,provider,email,encrypted_refresh_token,connection_status,last_verified_at,last_error,granted_scopes,created_at,updated_at';

@Injectable()
export class MailRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async upsertMailAccount(data: {
    userId: string;
    provider: 'GMAIL' | 'OUTLOOK';
    email: string;
    encryptedRefreshToken: string;
    grantedScopes?: string[];
  }): Promise<MailAccountRow> {
    const { data: account, error } = await this.supabase
      .from('mail_accounts')
      .upsert(
        {
          user_id: data.userId,
          provider: data.provider,
          email: data.email.trim().toLowerCase(),
          encrypted_refresh_token: data.encryptedRefreshToken,
          granted_scopes: data.grantedScopes ?? [],
          connection_status: 'connected',
          last_verified_at: new Date().toISOString(),
          last_error: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,provider,email' },
      )
      .select(ACCOUNT_SELECT)
      .single();

    if (error) this.databaseError('Erreur BDD Supabase', error.message);
    return account;
  }

  async listAccountsByUser(userId: string): Promise<MailAccountRow[]> {
    const { data, error } = await this.supabase
      .from('mail_accounts')
      .select(ACCOUNT_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (error)
      this.databaseError('Erreur lors de la récupération', error.message);
    return data ?? [];
  }

  async findAccountByIdForUser(
    userId: string,
    accountId: string,
  ): Promise<MailAccountRow | null> {
    const { data, error } = await this.supabase
      .from('mail_accounts')
      .select(ACCOUNT_SELECT)
      .eq('id', accountId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error)
      this.databaseError('Erreur lors de la récupération', error.message);
    return data;
  }

  async findAccountById(accountId: string): Promise<MailAccountRow | null> {
    const { data, error } = await this.supabase
      .from('mail_accounts')
      .select(ACCOUNT_SELECT)
      .eq('id', accountId)
      .maybeSingle();

    if (error)
      this.databaseError('Erreur lors de la récupération', error.message);
    return data;
  }

  async findAccountByUserAndProvider(
    userId: string,
    provider: 'GMAIL' | 'OUTLOOK',
  ): Promise<MailAccountRow | null> {
    const accounts = await this.listAccountsByUser(userId);
    return accounts.find((account) => account.provider === provider) ?? null;
  }

  async listAssignments(
    userId: string,
  ): Promise<Partial<Record<MailAccountUsage, string>>> {
    const { data, error } = await this.supabase
      .from('mail_account_assignments')
      .select('user_id,usage,mail_account_id')
      .eq('user_id', userId);

    if (error)
      this.databaseError(
        'Erreur lors de la récupération des usages',
        error.message,
      );

    return Object.fromEntries(
      ((data ?? []) as MailAccountAssignmentRow[]).map((item) => [
        item.usage,
        item.mail_account_id,
      ]),
    );
  }

  async findAccountForUsage(
    userId: string,
    usage: MailAccountUsage,
  ): Promise<MailAccountRow | null> {
    const assignments = await this.listAssignments(userId);
    const accountId = assignments[usage];
    return accountId ? this.findAccountByIdForUser(userId, accountId) : null;
  }

  async listProjectAssignments(
    projectId: string,
  ): Promise<Partial<Record<MailAccountUsage, string>>> {
    const { data, error } = await this.supabase
      .from('project_mail_account_assignments')
      .select('project_id,usage,mail_account_id')
      .eq('project_id', projectId);

    if (error)
      this.databaseError(
        'Erreur lors de la récupération des comptes partagés',
        error.message,
      );

    return Object.fromEntries(
      ((data ?? []) as ProjectMailAccountAssignmentRow[]).map((item) => [
        item.usage,
        item.mail_account_id,
      ]),
    );
  }

  async findAccountForProjectUsage(
    projectId: string,
    usage: MailAccountUsage,
  ): Promise<MailAccountRow | null> {
    const assignments = await this.listProjectAssignments(projectId);
    const accountId = assignments[usage];
    return accountId ? this.findAccountById(accountId) : null;
  }

  async assignProjectUsage(
    projectId: string,
    accountId: string,
    usage: MailAccountUsage,
    configuredBy: string,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('project_mail_account_assignments')
      .upsert(
        {
          project_id: projectId,
          usage,
          mail_account_id: accountId,
          configured_by: configuredBy,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'project_id,usage' },
      );

    if (error)
      this.databaseError(
        "Erreur lors de l'affectation du compte partagé",
        error.message,
      );
  }

  async assignMissingProjectUsages(
    projectId: string,
    accountId: string,
    usages: readonly MailAccountUsage[],
    configuredBy: string,
  ): Promise<void> {
    const current = await this.listProjectAssignments(projectId);
    const missing = usages.filter((usage) => !current[usage]);
    if (missing.length === 0) return;

    const { error } = await this.supabase
      .from('project_mail_account_assignments')
      .insert(
        missing.map((usage) => ({
          project_id: projectId,
          usage,
          mail_account_id: accountId,
          configured_by: configuredBy,
        })),
      );
    if (error)
      this.databaseError(
        "Erreur lors de l'initialisation des usages partagés",
        error.message,
      );
  }

  async unassignProjectUsage(
    projectId: string,
    usage: MailAccountUsage,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('project_mail_account_assignments')
      .delete()
      .eq('project_id', projectId)
      .eq('usage', usage);

    if (error)
      this.databaseError(
        "Erreur lors du retrait de l'affectation partagée",
        error.message,
      );
  }

  async assignUsage(
    userId: string,
    accountId: string,
    usage: MailAccountUsage,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('mail_account_assignments')
      .upsert(
        {
          user_id: userId,
          usage,
          mail_account_id: accountId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,usage' },
      );

    if (error)
      this.databaseError(
        "Erreur lors de l'affectation du compte",
        error.message,
      );
  }

  async unassignUsage(
    userId: string,
    usage: MailAccountUsage,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('mail_account_assignments')
      .delete()
      .eq('user_id', userId)
      .eq('usage', usage);

    if (error)
      this.databaseError(
        "Erreur lors du retrait de l'affectation du compte",
        error.message,
      );
  }

  async assignMissingUsages(
    userId: string,
    accountId: string,
    usages: readonly MailAccountUsage[],
  ): Promise<void> {
    const current = await this.listAssignments(userId);
    const missing = usages.filter((usage) => !current[usage]);
    if (missing.length === 0) return;

    const { error } = await this.supabase
      .from('mail_account_assignments')
      .insert(
        missing.map((usage) => ({
          user_id: userId,
          usage,
          mail_account_id: accountId,
        })),
      );
    if (error)
      this.databaseError(
        "Erreur lors de l'initialisation des usages",
        error.message,
      );
  }

  async updateConnectionHealth(
    accountId: string,
    status: 'connected' | 'reconnect_required',
    error: string | null,
  ): Promise<void> {
    const { error: databaseError } = await this.supabase
      .from('mail_accounts')
      .update({
        connection_status: status,
        last_verified_at: new Date().toISOString(),
        last_error: error,
        updated_at: new Date().toISOString(),
      })
      .eq('id', accountId);

    if (databaseError)
      this.databaseError(
        'Erreur lors de la mise à jour du compte e-mail',
        databaseError.message,
      );
  }

  async deleteAccount(userId: string, accountId: string): Promise<void> {
    const { error } = await this.supabase
      .from('mail_accounts')
      .delete()
      .eq('user_id', userId)
      .eq('id', accountId);

    if (error)
      this.databaseError(
        'Erreur lors de la déconnexion du compte e-mail',
        error.message,
      );
  }

  private databaseError(prefix: string, message: string): never {
    throw new InternalServerErrorException(`${prefix}: ${message}`);
  }
}
