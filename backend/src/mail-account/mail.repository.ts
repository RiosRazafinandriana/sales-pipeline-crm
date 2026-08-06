import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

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
          email: data.email,
          encrypted_refresh_token: data.encryptedRefreshToken,
          granted_scopes: data.grantedScopes ?? [],
          connection_status: 'connected',
          last_verified_at: new Date().toISOString(),
          last_error: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,provider' },
      )
      .select(
        'id,user_id,provider,email,encrypted_refresh_token,connection_status,last_verified_at,last_error,granted_scopes,created_at,updated_at',
      )
      .single();

    if (error) {
      throw new InternalServerErrorException(
        `Erreur BDD Supabase: ${error.message}`,
      );
    }

    return account as MailAccountRow;
  }

  async findAccountByUserAndProvider(
    userId: string,
    provider: 'GMAIL' | 'OUTLOOK',
  ): Promise<MailAccountRow | null> {
    const { data: account, error } = await this.supabase
      .from('mail_accounts')
      .select(
        'id,user_id,provider,email,encrypted_refresh_token,connection_status,last_verified_at,last_error,granted_scopes,created_at,updated_at',
      )
      .eq('user_id', userId)
      .eq('provider', provider)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        `Erreur lors de la récupération: ${error.message}`,
      );
    }

    return account as MailAccountRow | null;
  }

  async updateConnectionHealth(
    userId: string,
    provider: 'GMAIL' | 'OUTLOOK',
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
      .eq('user_id', userId)
      .eq('provider', provider);

    if (databaseError) {
      throw new InternalServerErrorException(
        `Erreur lors de la mise à jour du compte e-mail: ${databaseError.message}`,
      );
    }
  }

  async deleteAccount(
    userId: string,
    provider: 'GMAIL' | 'OUTLOOK',
  ): Promise<void> {
    const { error } = await this.supabase
      .from('mail_accounts')
      .delete()
      .eq('user_id', userId)
      .eq('provider', provider);

    if (error) {
      throw new InternalServerErrorException(
        `Erreur lors de la déconnexion du compte e-mail: ${error.message}`,
      );
    }
  }
}
