import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type {
  InteractionCommercialDto,
  InteractionHistoryItemDto,
} from './dto';

// Ligne prête à insérer dans `interactions` (colonnes snake_case du schéma).
// Les colonnes non pertinentes pour un type donné restent à null.
export interface InteractionRow {
  qualified_lead_id: string;
  commercial_id: string | null;
  devis_id?: string | null;
  appointment_id?: string | null;
  type: string;
  auteur_type: string;
  canal: string | null;
  contenu: string | null;
  duree_appel: number | null;
  statut_communication: string | null;
  // Toute date future (ISO 8601) : échéance de rappel aujourd'hui, date de rdv
  // à terme. Nulle sur les types qui n'en portent pas.
  date_planifiee: string | null;
}

export interface PersistedInteractionRecord extends InteractionRow {
  id: string;
  devis_id: string | null;
  created_at: string | null;
}

export interface LeadProjectRecord {
  id: string;
  project_id: string;
}

interface RawInteractionHistoryRecord extends Omit<
  InteractionHistoryItemDto,
  'commercial_accounts'
> {
  commercial_accounts:
    InteractionCommercialDto | InteractionCommercialDto[] | null;
}

type QueryResult<T> = {
  data: T;
  error: PostgrestError | null;
  count?: number | null;
};

const INTERACTION_HISTORY_PAGE_SIZE = 1000;

@Injectable()
export class InteractionsRepository {
  private readonly logger = new Logger(InteractionsRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  private handleError(
    context: string,
    error: PostgrestError,
    fallbackMessage: string,
  ): never {
    const logLine = `${context} (code ${error.code}): ${error.message}`;

    switch (error.code) {
      case '23503':
        // Violation de clé étrangère. Le commercial_id provient d'un utilisateur
        // authentifié + contrôlé par le RolesGuard : la seule FK réaliste en
        // faute est qualified_lead_id. Erreur imputable au client -> warn.
        this.logger.warn(logLine);
        throw new NotFoundException("Le lead qualifié ciblé n'existe pas.");
      case '23505':
        this.logger.warn(logLine);
        throw new ConflictException(
          "Un conflit est survenu lors de l'enregistrement de l'interaction.",
        );
      case '22P02':
        this.logger.warn(logLine);
        throw new BadRequestException(
          'Identifiant ou format de donnée invalide.',
        );
      default:
        // Cas inattendu (indisponibilité DB, contrainte oubliée...) -> vraie 500.
        this.logger.error(logLine, error.details);
        throw new InternalServerErrorException(fallbackMessage);
    }
  }

  async create(row: InteractionRow): Promise<PersistedInteractionRecord> {
    const rawResult: unknown = await this.supabase
      .from('interactions')
      .insert(row)
      .select()
      .single();
    const { data, error } =
      rawResult as QueryResult<PersistedInteractionRecord>;

    if (error) {
      this.handleError(
        'create',
        error,
        "Erreur lors de l'enregistrement de l'interaction.",
      );
    }

    return data;
  }

  // Plusieurs lignes en une seule instruction : un appel et le rappel qu'il
  // programme sont insérés ensemble ou pas du tout.
  async createMany(
    rows: InteractionRow[],
  ): Promise<PersistedInteractionRecord[]> {
    const rawResult: unknown = await this.supabase
      .from('interactions')
      .insert(rows)
      .select();
    const { data, error } = rawResult as QueryResult<
      PersistedInteractionRecord[] | null
    >;

    if (error) {
      this.handleError(
        'createMany',
        error,
        "Erreur lors de l'enregistrement des interactions.",
      );
    }

    return data ?? [];
  }

  async findLeadProjectById(leadId: string): Promise<LeadProjectRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('qualified_leads')
      .select('id, project_id')
      .eq('id', leadId)
      .maybeSingle();
    const { data, error } = rawResult as QueryResult<LeadProjectRecord | null>;

    if (error) {
      this.handleError(
        'findLeadProjectById',
        error,
        'Erreur lors de la récupération du lead.',
      );
    }

    return data;
  }

  async findAllByLeadId(leadId: string): Promise<InteractionHistoryItemDto[]> {
    const history: RawInteractionHistoryRecord[] = [];
    let totalCount: number | null = null;
    let offset = 0;

    do {
      const rawResult: unknown = await this.supabase
        .from('interactions')
        .select(
          `
            id,
            qualified_lead_id,
            commercial_id,
            appointment_id,
            devis_id,
            type,
            canal,
            auteur_type,
            contenu,
            date_planifiee,
            duree_appel,
            statut_communication,
            created_at,
            commercial_accounts (
              id,
              first_name,
              last_name
            )
          `,
          { count: 'exact' },
        )
        .eq('qualified_lead_id', leadId)
        .order('created_at', { ascending: false, nullsFirst: false })
        .order('id', { ascending: false })
        .range(offset, offset + INTERACTION_HISTORY_PAGE_SIZE - 1);
      const { data, error, count } = rawResult as QueryResult<
        RawInteractionHistoryRecord[] | null
      >;

      if (error) {
        this.handleError(
          'findAllByLeadId',
          error,
          "Erreur lors de la récupération de l'historique des interactions.",
        );
      }

      const page = data ?? [];
      history.push(...page);
      totalCount = count ?? totalCount;
      offset += page.length;

      if (page.length === 0) {
        break;
      }
    } while (totalCount === null || history.length < totalCount);

    return history.map((interaction) => ({
      ...interaction,
      commercial_accounts: Array.isArray(interaction.commercial_accounts)
        ? (interaction.commercial_accounts[0] ?? null)
        : interaction.commercial_accounts,
    }));
  }

  async findCommentsByLeadId(
    leadId: string,
  ): Promise<Record<string, unknown>[]> {
    const rawResult: unknown = await this.supabase
      .from('interactions')
      .select(
        `
      *,
      commercial_accounts (
        id,
        first_name,
        last_name,
        is_active,
        created_at
      )
    `,
      )
      .eq('qualified_lead_id', leadId)
      .eq('type', 'commentaire')
      .order('created_at', { ascending: false });
    const { data, error } = rawResult as QueryResult<
      Record<string, unknown>[] | null
    >;

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return data ?? [];
  }
}
