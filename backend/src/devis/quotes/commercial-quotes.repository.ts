import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import { Column, StatutDevis } from 'src/domain';
import type { QuoteLineItemDto } from '../shared/dto/quote-line-item.dto';
import type { QuoteTemplateView } from '../templates/quote-template.service';

const QUOTE_DOCUMENTS_BUCKET = 'quote-documents';

export interface QuoteLeadRecord {
  id: string;
  project_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  lead_status: Column;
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
  public_token_hash: string | null;
  public_token_expires_at: string | null;
  public_viewed_at: string | null;
  public_accepted_at: string | null;
  public_rejected_at: string | null;
  public_rejection_reason: string | null;
}

export interface PublicQuoteLinkRecord {
  id: string;
  valid_until: string;
  qualified_leads: { project_id: string } | { project_id: string }[] | null;
  public_token_encrypted: string | null;
}

export interface QuoteDocumentRecord {
  id: string;
  devis_number: string;
  document_path: string;
  qualified_leads: { project_id: string } | { project_id: string }[] | null;
}

export interface PublicQuoteRecord {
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
  public_token_hash: string | null;
  public_token_expires_at: string | null;
  public_viewed_at: string | null;
  public_accepted_at: string | null;
  public_rejected_at: string | null;
  public_rejection_reason: string | null;
  qualified_leads:
    | {
        id: string;
        project_id: string;
        lead_status: Column;
        full_name: string | null;
        email: string | null;
        phone: string | null;
        project_name?: string | null;
      }
    | {
        id: string;
        project_id: string;
        lead_status: Column;
        full_name: string | null;
        email: string | null;
        phone: string | null;
        project_name?: string | null;
      }[]
    | null;
  template_snapshot?: unknown;
  line_items?: unknown;
  signed_at?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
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
  introduction: string;
  terms: string;
  validityDays: number;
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

export interface EditableQuoteRecord extends GeneratedQuoteRecord {
  subject: string | null;
  introduction: string | null;
  terms: string | null;
  validity_days: number | null;
  line_items: unknown;
  template_snapshot: unknown;
  quote_template_id: string | null;
  public_token_encrypted: string | null;
  qualified_leads:
    | {
        id: string;
        project_id: string;
        full_name: string | null;
        email: string | null;
        phone: string | null;
      }
    | {
        id: string;
        project_id: string;
        full_name: string | null;
        email: string | null;
        phone: string | null;
      }[]
    | null;
}

export interface UpdateDraftQuote {
  quoteId: string;
  subject: string;
  introduction: string;
  terms: string;
  validityDays: number;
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
  updatedBy: string;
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

  async findLatestForLead(
    leadId: string,
  ): Promise<GeneratedQuoteRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        'id, qualified_lead_id, devis_number, amount_ht, amount_ttc, tax_rate, devise, devis_status, valid_until, pdf_url, document_path, created_at, public_token_hash, public_token_expires_at, public_viewed_at, public_accepted_at, public_rejected_at, public_rejection_reason',
      )
      .eq('qualified_lead_id', leadId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data, error } =
      rawResult as QueryResult<GeneratedQuoteRecord | null>;

    if (error) {
      this.fail(
        'findLatestForLead',
        error.message,
        'Impossible de vérifier les devis existants pour ce lead.',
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
        introduction: input.introduction,
        terms: input.terms,
        validity_days: input.validityDays,
        amount_ht: input.subtotalHt,
        tax_amount: input.taxAmount,
        amount_ttc: input.totalTtc,
        tax_rate: input.taxRate,
        devise: input.currency,
        devis_status: StatutDevis.BROUILLON,
        valid_until: input.validUntil,
        line_items: input.lineItems,
        template_snapshot: input.template,
        quote_template_id: input.template.id,
        pdf_url: input.documentUrl,
        document_path: input.documentPath,
        created_by: input.createdBy,
        created_at: input.createdAt,
      })
      .select(
        'id, qualified_lead_id, devis_number, amount_ht, amount_ttc, tax_rate, devise, devis_status, valid_until, pdf_url, document_path, created_at, public_token_hash, public_token_expires_at, public_viewed_at, public_accepted_at, public_rejected_at, public_rejection_reason',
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

  async findEditableById(quoteId: string): Promise<EditableQuoteRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        `
        id, qualified_lead_id, devis_number, subject, introduction, terms,
        validity_days, amount_ht, amount_ttc, tax_rate, tax_amount, devise,
        devis_status, valid_until, pdf_url, document_path, created_at,
        line_items, template_snapshot, quote_template_id,
        public_token_hash, public_token_encrypted, public_token_expires_at,
        public_viewed_at, public_accepted_at, public_rejected_at,
        public_rejection_reason,
        qualified_leads!inner(id, project_id, full_name, email, phone)
      `,
      )
      .eq('id', quoteId)
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<EditableQuoteRecord | null>;
    if (error) {
      this.fail(
        'findEditableById',
        error.message,
        'Impossible de charger le brouillon du devis.',
      );
    }
    return data;
  }

  async updateDraft(
    input: UpdateDraftQuote,
  ): Promise<GeneratedQuoteRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .update({
        subject: input.subject,
        introduction: input.introduction,
        terms: input.terms,
        validity_days: input.validityDays,
        amount_ht: input.subtotalHt,
        tax_amount: input.taxAmount,
        amount_ttc: input.totalTtc,
        tax_rate: input.taxRate,
        devise: input.currency,
        valid_until: input.validUntil,
        line_items: input.lineItems,
        template_snapshot: input.template,
        quote_template_id: input.template.id,
        pdf_url: input.documentUrl,
        document_path: input.documentPath,
        public_token_expires_at: input.validUntil,
        updated_at: new Date().toISOString(),
        updated_by: input.updatedBy,
      })
      .eq('id', input.quoteId)
      .eq('devis_status', StatutDevis.BROUILLON)
      .select(
        'id, qualified_lead_id, devis_number, amount_ht, amount_ttc, tax_rate, devise, devis_status, valid_until, pdf_url, document_path, created_at, public_token_hash, public_token_expires_at, public_viewed_at, public_accepted_at, public_rejected_at, public_rejection_reason',
      )
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<GeneratedQuoteRecord | null>;
    if (error) {
      this.fail(
        'updateDraft',
        error.message,
        "Impossible d'enregistrer les modifications du devis.",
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

  async findPublicLinkByQuoteId(
    quoteId: string,
  ): Promise<PublicQuoteLinkRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        'id, valid_until, public_token_encrypted, qualified_leads!inner(project_id)',
      )
      .eq('id', quoteId)
      .maybeSingle();
    const { data, error } =
      rawResult as QueryResult<PublicQuoteLinkRecord | null>;

    if (error) {
      this.fail(
        'findPublicLinkByQuoteId',
        error.message,
        'Impossible de retrouver le lien public du devis.',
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

  async findPublicQuoteById(
    quoteId: string,
  ): Promise<PublicQuoteRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        `
        id,
        qualified_lead_id,
        devis_number,
        amount_ht,
        amount_ttc,
        tax_rate,
        devise,
        devis_status,
        valid_until,
        pdf_url,
        document_path,
        created_at,
        public_token_hash,
        public_token_expires_at,
        public_viewed_at,
        public_accepted_at,
        public_rejected_at,
        public_rejection_reason,
        signed_at,
        rejected_at,
        rejection_reason,
        qualified_leads!inner (
          id,
          project_id,
          lead_status,
          full_name,
          email,
          phone
        )
      `,
      )
      .eq('id', quoteId)
      .maybeSingle();

    const { data, error } = rawResult as QueryResult<PublicQuoteRecord | null>;
    if (error) {
      this.fail(
        'findPublicQuoteById',
        error.message,
        'Impossible de préparer la prévisualisation du devis.',
      );
    }
    return data;
  }

  async findByPublicTokenHash(
    tokenHash: string,
  ): Promise<PublicQuoteRecord | null> {
    const rawResult: unknown = await this.supabase
      .from('devis')
      .select(
        `
        id,
        qualified_lead_id,
        devis_number,
        amount_ht,
        amount_ttc,
        tax_rate,
        devise,
        devis_status,
        valid_until,
        pdf_url,
        document_path,
        created_at,
        public_token_hash,
        public_token_expires_at,
        public_viewed_at,
        public_accepted_at,
        public_rejected_at,
        public_rejection_reason,
        signed_at,
        rejected_at,
        rejection_reason,
        qualified_leads!inner (
          id,
          project_id,
          lead_status,
          full_name,
          email,
          phone
        )
      `,
      )
      .eq('public_token_hash', tokenHash)
      .maybeSingle();

    const { data, error } = rawResult as QueryResult<PublicQuoteRecord | null>;
    if (error) {
      this.fail(
        'findByPublicTokenHash',
        error.message,
        'Impossible de retrouver le devis public.',
      );
    }
    return data;
  }

  async updatePublicAccess(
    quoteId: string,
    input: {
      publicTokenHash: string;
      publicTokenEncrypted: string;
      publicTokenExpiresAt: string;
    },
  ): Promise<void> {
    const { error } = await this.supabase
      .from('devis')
      .update({
        public_token_hash: input.publicTokenHash,
        public_token_encrypted: input.publicTokenEncrypted,
        public_token_expires_at: input.publicTokenExpiresAt,
        public_viewed_at: null,
        public_accepted_at: null,
        public_rejected_at: null,
        public_rejection_reason: null,
      })
      .eq('id', quoteId);

    if (error) {
      this.fail(
        'updatePublicAccess',
        error.message,
        "Impossible de préparer l'accès public au devis.",
      );
    }
  }

  async markPublicViewed(quoteId: string, viewedAt: string): Promise<boolean> {
    const rawResult: unknown = await this.supabase.rpc(
      'record_public_quote_consultation',
      {
        p_quote_id: quoteId,
        p_viewed_at: viewedAt,
      },
    );
    const { data, error } = rawResult as QueryResult<boolean | null>;

    if (error) {
      this.fail(
        'markPublicViewed',
        error.message,
        'Impossible de tracer la consultation du devis.',
      );
    }

    return data === true;
  }

  async markPublicAccepted(quoteId: string, acceptedAt: string): Promise<void> {
    const { error } = await this.supabase
      .from('devis')
      .update({
        devis_status: StatutDevis.SIGNE,
        signed_at: acceptedAt,
        public_accepted_at: acceptedAt,
        public_rejected_at: null,
        public_rejection_reason: null,
      })
      .eq('id', quoteId);

    if (error) {
      this.fail(
        'markPublicAccepted',
        error.message,
        "Impossible d'enregistrer l'acceptation du devis.",
      );
    }
  }

  async markPublicRejected(
    quoteId: string,
    rejectedAt: string,
    reason: string,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('devis')
      .update({
        devis_status: StatutDevis.REFUSE,
        rejected_at: rejectedAt,
        rejection_reason: reason,
        public_rejected_at: rejectedAt,
        public_rejection_reason: reason,
        public_accepted_at: null,
      })
      .eq('id', quoteId);

    if (error) {
      this.fail(
        'markPublicRejected',
        error.message,
        "Impossible d'enregistrer le refus du devis.",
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
