import { Injectable, Inject, Logger } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../config/supabase.providers';

@Injectable()
export class UtilisateursRepository {
  private readonly logger = new Logger(UtilisateursRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async getComCount() {
    const { data, error, count } = await this.supabase
      .from('utilisateurs')
      .select(
        `
          id,
          roles!inner (
            role_name
          )
        `,
        { count: 'exact', head: true },
      )
      .ilike('roles.role_name', '%commercial%');

    if (error) {
      this.logger.error('Erreur lors du comptage :', error);
      throw new Error(error.message);
    }

    return count;
  }
}
