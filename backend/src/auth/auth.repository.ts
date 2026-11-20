import { Inject, Injectable } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';
import {
  hasActiveAssignedProject,
  hasActiveOwnedProject,
} from './active-project-access';

// Ligne de la table users telle qu'utilisée par le flux d'auth.
export interface UserRecord {
  id: string;
  email: string;
  password_hash: string;
  is_active: boolean;
  hashed_refresh_token: string | null;
  roles: { role_name: string } | { role_name: string }[] | null;
}

@Injectable()
export class AuthRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  private readonly userSelect = `
    id,
    email,
    password_hash,
    is_active,
    hashed_refresh_token,
    roles ( role_name )
  `;

  async findByEmail(email: string): Promise<UserRecord | null> {
    const { data, error } = await this.supabase
      .from('users')
      .select(this.userSelect)
      .eq('email', email)
      .maybeSingle();

    if (error) {
      throw new Error(`[AuthRepository] findByEmail: ${error.message}`);
    }
    return data as UserRecord | null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    const { data, error } = await this.supabase
      .from('users')
      .select(this.userSelect)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw new Error(`[AuthRepository] findById: ${error.message}`);
    }
    return data as UserRecord | null;
  }

  async hasActiveOwnedProject(accountId: string): Promise<boolean> {
    return hasActiveOwnedProject(this.supabase, accountId);
  }

  async hasActiveAssignedProject(commercialId: string): Promise<boolean> {
    return hasActiveAssignedProject(this.supabase, commercialId);
  }

  async getRoleIdByName(roleName: string): Promise<number> {
    const { data, error } = await this.supabase
      .from('roles')
      .select('id')
      .eq('role_name', roleName)
      .single();

    if (error || !data) {
      throw new Error(
        `[AuthRepository] rôle introuvable : '${roleName}' (${error?.message ?? 'aucune ligne'})`,
      );
    }
    return data.id as number;
  }

  async createUser(
    email: string,
    passwordHash: string,
    roleId: number,
  ): Promise<{ id: string; email: string }> {
    const { data, error } = await this.supabase
      .from('users')
      .insert({ email, password_hash: passwordHash, role_id: roleId })
      .select('id, email')
      .single();

    if (error || !data) {
      throw new Error(
        `[AuthRepository] createUser: ${error?.message ?? 'insertion échouée'}`,
      );
    }
    return data as { id: string; email: string };
  }

  async createClientAccount(
    userId: string,
    accountName: string,
    contactName: string | undefined,
    contactEmail: string,
  ): Promise<void> {
    const { error } = await this.supabase.from('client_accounts').insert({
      id: userId,
      account_name: accountName,
      contact_name: contactName ?? '',
      contact_email: contactEmail,
    });

    if (error) {
      throw new Error(`[AuthRepository] createClientAccount: ${error.message}`);
    }
  }

  async createCommercialAccount(
    userId: string,
    firstName: string,
    lastName: string,
    accountId: string,
  ): Promise<void> {
    const { error } = await this.supabase.from('commercial_accounts').insert({
      id: userId,
      first_name: firstName,
      last_name: lastName,
      account_id: accountId,
    });

    if (error) {
      throw new Error(
        `[AuthRepository] createCommercialAccount: ${error.message}`,
      );
    }
  }

  // Compensation si la création du profil échoue après l'insertion du user
  // (pas de transaction cross-tables via supabase-js — voir note dans le service).
  async deleteUser(userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('users')
      .delete()
      .eq('id', userId);

    if (error) {
      throw new Error(`[AuthRepository] deleteUser: ${error.message}`);
    }
  }

  async setRefreshTokenHash(userId: string, hash: string): Promise<void> {
    const { error } = await this.supabase
      .from('users')
      .update({ hashed_refresh_token: hash })
      .eq('id', userId);

    if (error) {
      throw new Error(`[AuthRepository] setRefreshTokenHash: ${error.message}`);
    }
  }

  async clearRefreshTokenHash(userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('users')
      .update({ hashed_refresh_token: null })
      .eq('id', userId);

    if (error) {
      throw new Error(
        `[AuthRepository] clearRefreshTokenHash: ${error.message}`,
      );
    }
  }
}
