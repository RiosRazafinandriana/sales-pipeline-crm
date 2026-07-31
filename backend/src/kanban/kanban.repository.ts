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

  async setLeadStatus(idLead: string, status: string) {
    const { error } = await this.supabase
      .from('qualified_leads')
      .update({ lead_status: status })
      .eq('id', idLead)

    if (error) {
      this.handleError(
        'setLeadStatus',
        error,
        'Erreur lors de la mise à jour du statut du lead.',
      );
    }
  }

  // insertion d'une interaction de type changement_statut
  async createInteractionStatusChange(idLead: string, idCommercial: string, type: string, auteur: string, contenu: string) {
    const { error } = await this.supabase
      .from('interactions')
      .insert([
        {
          qualified_lead_id: idLead,
          commercial_id: idCommercial,
          type: type,
          auteur_type: auteur,
          contenu: contenu
        }
      ])

    if (error) {
      this.handleError(
        'createInteractionStatusChange',
        error,
        "Erreur lors de l'insertion de l'interaction.",
      );
    }
  }

  async setLeadPriority(idLead: string, priority: boolean) {
    const { data, error } = await this.supabase
      .from('qualified_leads')
      .update({ est_priorite: priority })
      .eq('id', idLead) 
      .select() 
      .single(); 

    if (error) {
      throw new InternalServerErrorException(
        `Erreur lors de la mise à jour de la priorité : ${error.message}`,
      );
    }

    return data;
  }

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
}
