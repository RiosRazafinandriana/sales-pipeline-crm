import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PostgrestError } from '@supabase/supabase-js';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';

@Injectable()
export class KanbanRepository {
  private readonly logger = new Logger(KanbanRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  private handleError(
    context: string,
    error: PostgrestError,
    fallbackMessage: string,
  ): never {
    this.logger.error(
      `${context} (code ${error.code}): ${error.message}`,
      error.details,
    );

    switch (error.code) {
      case '23505':
        throw new ConflictException(
          "Un conflit est survenu lors de l'opération.",
        );
      case '22P02':
        throw new BadRequestException(
          'Identifiant ou format de donnée invalide.',
        );
      default:
        throw new InternalServerErrorException(fallbackMessage);
    }
  }

  // Neutralise les caractères qui ont une signification dans la syntaxe des
  // filtres PostgREST (.or(), ilike) afin d'éviter toute injection de filtre.
  private sanitizeSearchTerm(search: string): string {
    return search.replace(/[,()%*\\:]/g, ' ').trim();
  }

  async getLeadsByStatus(status: string[], projectId: string, search?: string) {
    let query = this.supabase
      .from('qualified_leads')
      .select(
        `
                *,
                devis (
                  id,
                  devis_number,
                  devis_status,
                  amount_ttc,
                  devise,
                  pdf_url,
                  created_at
                )
            `,
      )
      .eq('project_id', projectId)
      .in('lead_status', status);

    if (search) {
      const term = this.sanitizeSearchTerm(search);

      if (term.length > 0) {
        query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
      }
    }

    const { data, error } = await query;

    if (error) {
      this.handleError(
        'getLeadsByStatus',
        error,
        'Erreur lors de la récupération des leads.',
      );
    }

    return { leads: data };
  }

  async updateLeadStatus(idLead: string, newStatus: string) {
    const { data, error } = await this.supabase
      .from('qualified_leads')
      .update({ lead_status: newStatus })
      .eq('id', idLead)
      .select();

    if (error) {
      this.handleError(
        'updateLeadStatus',
        error,
        'Erreur lors de la mise à jour du lead.',
      );
    }

    if (!data || data.length === 0) {
      return null;
    }

    return data[0];
  }

  async setLeadPriority(idLead: string, priority: boolean) {
    const { data, error } = await this.supabase
      .from('qualified_leads') // Adaptez le nom de la table si nécessaire
      .update({ est_priorite: priority }) // Le champ à mettre à jour
      .eq('id', idLead) // Condition sur l'UUID du lead
      .select() // Permet de retourner l'enregistrement mis à jour
      .single(); // Retourne un objet unique au lieu d'un tableau

    if (error) {
      throw new InternalServerErrorException(
        `Erreur lors de la mise à jour de la priorité : ${error.message}`,
      );
    }

    return data;
  }
}
