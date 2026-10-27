import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

export type AdminUserRecord = {
  id: string;
  email: string;
  is_active: boolean | null;
  created_at: string;
  roles: { role_name: string } | { role_name: string }[] | null;
};

export type ClientProfileRecord = {
  id: string;
  account_name: string;
  contact_name: string | null;
  is_active: boolean | null;
};

export type CommercialProfileRecord = {
  id: string;
  first_name: string;
  last_name: string;
  account_id: string | null;
  is_active: boolean | null;
};

const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AdminUsersRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async listUsers(): Promise<AdminUserRecord[]> {
    const { data, error } = await this.supabase
      .from('users')
      .select('id, email, is_active, created_at, roles ( role_name )')
      .order('created_at', { ascending: false });
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les utilisateurs.',
      );
    return data ?? [];
  }

  async listClients(): Promise<ClientProfileRecord[]> {
    const { data, error } = await this.supabase
      .from('client_accounts')
      .select('id, account_name, contact_name, is_active')
      .order('account_name');
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les clients.',
      );
    return data ?? [];
  }

  async listCommercials(): Promise<CommercialProfileRecord[]> {
    const { data, error } = await this.supabase
      .from('commercial_accounts')
      .select('id, first_name, last_name, account_id, is_active');
    if (error)
      throw new InternalServerErrorException(
        'Impossible de charger les commerciaux.',
      );
    return data ?? [];
  }

  async findClient(id: string): Promise<ClientProfileRecord | null> {
    const { data, error } = await this.supabase
      .from('client_accounts')
      .select('id, account_name, contact_name, is_active')
      .eq('id', id)
      .maybeSingle();
    if (error)
      throw new InternalServerErrorException(
        'Impossible de vérifier le client.',
      );
    return data;
  }

  async updateUserStatus(id: string, isActive: boolean): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('users')
      .update({
        is_active: isActive,
        ...(!isActive && { hashed_refresh_token: null }),
      })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error)
      throw new InternalServerErrorException(
        'Impossible de modifier le statut du compte.',
      );
    return Boolean(data);
  }

  async updateProfileStatus(
    table: 'client_accounts' | 'commercial_accounts',
    id: string,
    isActive: boolean,
  ): Promise<void> {
    const { error } = await this.supabase
      .from(table)
      .update({ is_active: isActive })
      .eq('id', id);
    if (error)
      throw new InternalServerErrorException(
        'Impossible de modifier le statut du profil.',
      );
  }

  translateCreateError(error: PostgrestError, fallback: string): Error {
    if (error.code === UNIQUE_VIOLATION) {
      return new ConflictException('Cette adresse email est déjà utilisée.');
    }
    return new InternalServerErrorException(fallback);
  }
}
