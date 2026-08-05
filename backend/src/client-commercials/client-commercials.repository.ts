import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

type CommercialUserRow = { email: string; is_active: boolean | null };

export type CommercialRecord = {
  id: string;
  account_id: string | null;
  first_name: string;
  last_name: string;
  is_active: boolean | null;
  created_at: string;
  // PostgREST renvoie une relation imbriquée tantôt en objet, tantôt en
  // tableau, selon la cardinalité qu'il infère : même normalisation que dans
  // ProjectsRepository.
  users: CommercialUserRow | CommercialUserRow[] | null;
};

type AssignmentProjectRow = {
  id: string;
  project_name: string;
  status: string;
};

export type AssignmentRecord = {
  commercial_id: string;
  projects: AssignmentProjectRow | AssignmentProjectRow[] | null;
};

export type CommercialProfilePayload = {
  first_name?: string;
  last_name?: string;
  is_active?: boolean;
};

export type CommercialUserPayload = {
  email?: string;
  password_hash?: string;
  is_active?: boolean;
};

// Violation de contrainte d'unicité côté Postgres.
const UNIQUE_VIOLATION = '23505';

const COMMERCIAL_SELECT =
  'id, account_id, first_name, last_name, is_active, created_at, users!inner ( email, is_active )';

const ASSIGNMENT_SELECT =
  'commercial_id, projects!inner ( id, project_name, status )';

@Injectable()
export class ClientCommercialsRepository {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async listByAccount(accountId: string): Promise<CommercialRecord[]> {
    const { data, error } = await this.supabase
      .from('commercial_accounts')
      .select(COMMERCIAL_SELECT)
      .eq('account_id', accountId)
      .order('is_active', { ascending: false })
      .order('last_name', { ascending: true })
      .order('first_name', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de charger les commerciaux.',
      );
    }
    return data ?? [];
  }

  async findOwned(
    accountId: string,
    commercialId: string,
  ): Promise<CommercialRecord | null> {
    const { data, error } = await this.supabase
      .from('commercial_accounts')
      .select(COMMERCIAL_SELECT)
      .eq('account_id', accountId)
      .eq('id', commercialId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de charger le commercial.',
      );
    }
    return data;
  }

  // Double filtre volontaire : sur les commerciaux demandés ET sur le compte
  // propriétaire des projets. Le second seul suffirait, mais il rend la
  // requête sûre même si la liste d'ids était mal construite en amont.
  async listAssignments(
    accountId: string,
    commercialIds: string[],
  ): Promise<AssignmentRecord[]> {
    if (commercialIds.length === 0) {
      return [];
    }

    const { data, error } = await this.supabase
      .from('commercial_projects')
      .select(ASSIGNMENT_SELECT)
      .eq('projects.account_id', accountId)
      .in('commercial_id', commercialIds);

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de charger les affectations.',
      );
    }
    return data ?? [];
  }

  async listAssignedProjectIds(commercialId: string): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('commercial_projects')
      .select('project_id')
      .eq('commercial_id', commercialId);

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de charger les affectations.',
      );
    }
    return (data ?? []).map((row) => row.project_id as string);
  }

  async findOwnedProjectIds(
    accountId: string,
    projectIds: string[],
  ): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('projects')
      .select('id')
      .eq('account_id', accountId)
      .in('id', projectIds);

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de vérifier les projets sélectionnés.',
      );
    }
    return (data ?? []).map((row) => row.id as string);
  }

  async insertCommercialAccount(input: {
    id: string;
    first_name: string;
    last_name: string;
    account_id: string;
  }): Promise<void> {
    const { error } = await this.supabase
      .from('commercial_accounts')
      .insert(input);

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de créer le commercial.',
      );
    }
  }

  async updateCommercialAccount(
    accountId: string,
    commercialId: string,
    input: CommercialProfilePayload,
  ): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('commercial_accounts')
      .update(input)
      .eq('account_id', accountId)
      .eq('id', commercialId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de modifier le commercial.',
      );
    }
    return Boolean(data);
  }

  // Aucun filtre de tenant possible ici : users ne porte pas account_id.
  // L'appelant doit avoir validé la propriété via findOwned au préalable.
  async updateUser(
    userId: string,
    input: CommercialUserPayload,
  ): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('users')
      .update(input)
      .eq('id', userId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw this.translate(error, 'Impossible de modifier le compte.');
    }
    return Boolean(data);
  }

  async addAssignments(
    commercialId: string,
    projectIds: string[],
  ): Promise<void> {
    if (projectIds.length === 0) {
      return;
    }

    const { error } = await this.supabase.from('commercial_projects').insert(
      projectIds.map((projectId) => ({
        commercial_id: commercialId,
        project_id: projectId,
      })),
    );

    // La clé primaire (commercial_id, project_id) fait lever 23505 si deux
    // requêtes concurrentes affectent le même projet : la ligne est déjà dans
    // l'état voulu, il n'y a rien à corriger.
    if (error && error.code !== UNIQUE_VIOLATION) {
      throw new InternalServerErrorException(
        "Impossible d'affecter les projets.",
      );
    }
  }

  async removeAssignments(
    commercialId: string,
    projectIds: string[],
  ): Promise<void> {
    if (projectIds.length === 0) {
      return;
    }

    const { error } = await this.supabase
      .from('commercial_projects')
      .delete()
      .eq('commercial_id', commercialId)
      .in('project_id', projectIds);

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de retirer les projets.',
      );
    }
  }

  // La suppression de users cascade sur commercial_accounts,
  // commercial_projects et mail_accounts, et passe interactions.commercial_id
  // à NULL : l'historique survit mais n'est plus rattaché.
  async deleteUser(userId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('users')
      .delete()
      .eq('id', userId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        'Impossible de supprimer le commercial.',
      );
    }
    return Boolean(data);
  }

  // L'index unique sur users.email est le vrai garde-fou : le pré-contrôle du
  // service peut être doublé par une insertion concurrente.
  private translate(error: PostgrestError, fallback: string): Error {
    if (error.code === UNIQUE_VIOLATION) {
      return new ConflictException('Cette adresse email est déjà utilisée.');
    }
    return new InternalServerErrorException(fallback);
  }
}
