import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import { LeadStatus } from 'src/domain/state/lead-status.enum';
import type { QuoteLineItemDto } from '../shared/dto/quote-line-item.dto';
import type { QuoteTemplateView } from '../templates/quote-template.service';
import { StatutDevis } from './quote.constants';

const QUOTE_DOCUMENTS_BUCKET = 'quote-documents';

export interface QuoteLeadRecord {
  id: string;
  project_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  lead_status: LeadStatus;
}

export interface GeneratedQuoteRecord {
  id: string;
  qualified_lead_id: string;
  devis_number: string;
  amount_ht: number | string;
  amount_ttc: number | string;
  tax_rate: number | string;
  devise: string;
  devis_status: StatutDevis;
  valid_until: string;
  pdf_url: string;
  document_path: string;
  created_at: string;
}

export interface QuoteDocumentRecord {
  id: string;
  devis_number: string;
  document_path: string;
  qualified_leads: { project_id: string } | { project_id: string }[] | null;
}

type QueryResult<T> = {
  data: T;
  error: PostgrestError | null;
};

export interface InsertGeneratedQuote {
  id: string;
  leadId: string;
  number: string;
  subject: string;
  currency: string;
  taxRate: number;
  subtotalHt: number;
  taxAmount: number;
  totalTtc: number;
  validUntil: string;
  lineItems: QuoteLineItemDto[];
  template: QuoteTemplateView;
  documentPath: string;
  documentUrl: string;
  createdBy: string;
  createdAt: string;
}

@Injectable()
export class CommercialQuotesRepository {
  private readonly logger = new Logger(CommercialQuotesRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findLeadById(leadId: string): Promise<QuoteLeadRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('qualified_leads')
      .select('id, project_id, full_name, email, phone, lead_status')
      .eq('id', leadId)
      .maybeSingle();
    const { data, error } = rawResult as QueryResult<QuoteLeadRecord | null>;

    if (error) {
      this.fail('findLeadById', error.message, 'Impossible de lire le lead.');
    }
    return data;
  }

  async findDraftForLead(leadId: string): Promise<GeneratedQuoteRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        'id, qualified_lead_id, devis_number, amount_ht, amount_ttc, tax_rate, devise, devis_status, valid_until, pdf_url, document_path, created_at',
      )
      .eq('qualified_lead_id', leadId)
      .eq('devis_status', StatutDevis.BROUILLON)
      .not('document_path', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<GeneratedQuoteRecord | null>;

    if (error) {
      this.fail(
        'findDraftForLead',
        error.message,
        'Impossible de vérifier les devis existants.',
      );
    }
    return data;
  }

  async uploadDocument(path: string, pdf: Buffer): Promise<void> {
    const { error } = await this.supabase.storage
      .from(QUOTE_DOCUMENTS_BUCKET)
      .upload(path, pdf, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      this.fail(
        'uploadDocument',
        error.message,
        "Impossible d'enregistrer le fichier du devis.",
      );
    }
  }

  async insertGeneratedQuote(
    input: InsertGeneratedQuote,
  ): Promise<GeneratedQuoteRecord> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .insert({
        id: input.id,
        qualified_lead_id: input.leadId,
        devis_number: input.number,
        subject: input.subject,
        amount_ht: input.subtotalHt,
        tax_amount: input.taxAmount,
        amount_ttc: input.totalTtc,
        tax_rate: input.taxRate,
        devise: input.currency,
        devis_status: StatutDevis.BROUILLON,
        valid_until: input.validUntil,
        line_items: input.lineItems,
        template_snapshot: input.template,
        pdf_url: input.documentUrl,
        document_path: input.documentPath,
        created_by: input.createdBy,
        created_at: input.createdAt,
      })
      .select(
        'id, qualified_lead_id, devis_number, amount_ht, amount_ttc, tax_rate, devise, devis_status, valid_until, pdf_url, document_path, created_at',
      )
      .single();
    const { data, error } = rawResult as QueryResult<GeneratedQuoteRecord>;

    if (error) {
      if (error.code === '23505') {
        throw new ConflictException('Un devis a déjà été créé pour ce lead.');
      }
      this.fail(
        'insertGeneratedQuote',
        error.message,
        "Impossible d'enregistrer le devis.",
      );
    }

    return data;
  }

  async findDocumentByQuoteId(
    quoteId: string,
  ): Promise<QuoteDocumentRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        'id, devis_number, document_path, qualified_leads!inner(project_id)',
      )
      .eq('id', quoteId)
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<QuoteDocumentRecord | null>;

    if (error) {
      this.fail(
        'findDocumentByQuoteId',
        error.message,
        'Impossible de retrouver le fichier du devis.',
      );
    }
    return data;
  }

  async downloadDocument(path: string): Promise<Buffer> {
    const { data, error } = await this.supabase.storage
      .from(QUOTE_DOCUMENTS_BUCKET)
      .download(path);

    if (error || !data) {
      this.fail(
        'downloadDocument',
        error?.message ?? 'Fichier absent',
        'Le fichier du devis est indisponible.',
      );
    }

    return Buffer.from(await data.arrayBuffer());
  }

  async cleanupGeneratedQuote(quoteId: string, path: string): Promise<void> {
    const [databaseResult, storageResult] = await Promise.all([
      this.supabase.from('devis').delete().eq('id', quoteId),
      this.supabase.storage.from(QUOTE_DOCUMENTS_BUCKET).remove([path]),
    ]);

    if (databaseResult.error || storageResult.error) {
      this.logger.warn(
        `Nettoyage incomplet du devis ${quoteId}: ${
          databaseResult.error?.message ??
          storageResult.error?.message ??
          'erreur inconnue'
        }`,
      );
    }
  }

  async cleanupDocument(path: string): Promise<void> {
    const { error } = await this.supabase.storage
      .from(QUOTE_DOCUMENTS_BUCKET)
      .remove([path]);
    if (error) {
      this.logger.warn(
        `Nettoyage incomplet du document ${path}: ${error.message}`,
      );
    }
  }

  private fail(
    operation: string,
    technicalMessage: string,
    publicMessage: string,
  ): never {
    this.logger.error(`${operation}: ${technicalMessage}`);
    throw new InternalServerErrorException(publicMessage);
  }
}
