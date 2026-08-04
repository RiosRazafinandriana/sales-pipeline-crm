import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PostgrestError } from '@supabase/supabase-js';
import { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import {
  appelState,
  Canal,
  Column,
  InteractionActorType,
  InteractionsType,
  StatutDevis,
  StatutMessage,
} from 'src/domain';
import { decryptPublicQuoteToken } from 'src/devis/quotes/public-quote-token.crypto';

// La table interactions est polymorphe : le type détermine les colonnes remplies.
// Les champs optionnels absents ne sont pas sérialisés, la colonne reste NULL.
// Le lead n'y figure pas : il est porté par la transition, donc commun à toutes.
type BaseInteractionInput = {
  idCommercial?: string;
  auteur: InteractionActorType;
  contenu?: string;
  canal?: Canal;
  date_planifiee?: string;
  duree_appel?: number;
  // Colonne partagée : issue d'appel pour un `appel`, statut d'envoi pour un
  // `message`.
  statut_communication?: appelState | StatutMessage;
};

type StandardInteractionInput = BaseInteractionInput & {
  type: Exclude<InteractionsType, InteractionsType.REPONSE_DEVIS>;
  idQuote?: never;
};

type QuoteResponseInteractionInput = BaseInteractionInput & {
  type: InteractionsType.REPONSE_DEVIS;
  idQuote: string;
  contenu: string;
};

export type InteractionInput =
  StandardInteractionInput | QuoteResponseInteractionInput;

export type QuoteInput = {
  idQuote: string;
  quoteStatus?: StatutDevis;
};

export type TransitionInput = {
  idLead: string;
  leadStatus: Column;
  interactions: InteractionInput[];
  quote?: QuoteInput;
};

@Injectable()
export class KanbanRepository {
  private readonly logger = new Logger(KanbanRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  // Un seul aller-retour : la fonction Postgres écrit le statut et les
  // interactions dans la même transaction.
  async applyTransition(transition: TransitionInput) {
    const { error } = await this.supabase.rpc('kanban_apply_transition', {
      p_lead_id: transition.idLead,
      p_lead_status: transition.leadStatus,
      p_interactions: transition.interactions.map((interaction) => ({
        commercial_id: interaction.idCommercial,
        devis_id: interaction.idQuote,
        type: interaction.type,
        auteur_type: interaction.auteur,
        canal: interaction.canal,
        contenu: interaction.contenu,
        date_planifiee: interaction.date_planifiee,
        duree_appel: interaction.duree_appel,
        statut_communication: interaction.statut_communication,
      })),
      p_quote_id: transition.quote?.idQuote ?? null,
      p_quote_status: transition.quote?.quoteStatus ?? null,
    });

    if (error) {
      this.handleError(
        'applyTransition',
        error,
        "Erreur lors de l'application de la transition.",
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
      case '23503':
      case 'P0002':
        // Violation de FK sur interactions : qualified_lead_id, commercial_id
        // ou devis_id pointe vers une ligne absente.
        throw new NotFoundException(
          "Le lead, le commercial ou le devis ciblé n'existe pas.",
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
                  public_token_encrypted,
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

    return {
      leads: (data ?? []).map((lead) => ({
        ...lead,
        devis: Array.isArray(lead.devis)
          ? lead.devis.map((quote) => this.addPublicUrl(quote))
          : lead.devis
            ? this.addPublicUrl(lead.devis)
            : lead.devis,
      })),
    };
  }

  private addPublicUrl<T extends { public_token_encrypted?: string | null }>(
    quote: T,
  ): Omit<T, 'public_token_encrypted'> & { public_url: string | null } {
    let publicUrl: string | null = null;
    if (quote.public_token_encrypted) {
      try {
        const token = decryptPublicQuoteToken(quote.public_token_encrypted);
        publicUrl = `/devis/consult/${token}`;
      } catch (error) {
        this.logger.warn(
          `Lien public du devis indisponible: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    const { public_token_encrypted: _, ...safeQuote } = quote;
    return { ...safeQuote, public_url: publicUrl };
  }
}
