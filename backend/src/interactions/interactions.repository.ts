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

// Ligne prête à insérer dans `interactions` (colonnes snake_case du schéma).
// Les colonnes non pertinentes pour un type donné restent à null.
export interface InteractionRow {
  qualified_lead_id: string;
  commercial_id: string | null;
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

  async create(row: InteractionRow) {
    const { data, error } = await this.supabase
      .from('interactions')
      .insert(row)
      .select()
      .single();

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
  async createMany(rows: InteractionRow[]) {
    const { data, error } = await this.supabase
      .from('interactions')
      .insert(rows)
      .select();

    if (error) {
      this.handleError(
        'createMany',
        error,
        "Erreur lors de l'enregistrement des interactions.",
      );
    }

    return data ?? [];
  }

  async findCommentsByLeadId(leadId: string) {
    const { data, error } = await this.supabase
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

    if (error) {
      throw new InternalServerErrorException(error.message);
    }

    return data;
  }
}
