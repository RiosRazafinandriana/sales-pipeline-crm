import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type {
  QuotePaymentMethod,
  QuotePaymentStatus,
  StatutDevis,
} from 'src/domain';

export type QuotePaymentContext = {
  id: string;
  amount_ttc: number | string;
  paid_amount: number | string;
  payment_status: QuotePaymentStatus;
  devis_status: StatutDevis;
  devise: string;
  qualified_leads:
    | { id: string; project_id: string }
    | Array<{ id: string; project_id: string }>
    | null;
};

export type QuotePaymentRow = {
  id: string;
  devis_id: string;
  amount: number | string;
  currency: string;
  paid_at: string;
  method: QuotePaymentMethod;
  reference: string | null;
  note: string | null;
  recorded_by: string | null;
  created_at: string;
};

type QueryResult<T> = { data: T; error: PostgrestError | null };

@Injectable()
export class QuotePaymentsRepository {
  private readonly logger = new Logger(QuotePaymentsRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async findContext(quoteId: string): Promise<QuotePaymentContext | null> {
    const raw: unknown = await this.supabase
      .from('devis')
      .select(
        'id, amount_ttc, paid_amount, payment_status, devis_status, devise, qualified_leads!inner(id, project_id)',
      )
      .eq('id', quoteId)
      .maybeSingle();
    const { data, error } = raw as QueryResult<QuotePaymentContext | null>;
    if (error) this.fail('findContext', error, 'Impossible de lire le devis.');
    return data;
  }

  async record(input: {
    quoteId: string;
    amount: number;
    paidAt: string;
    method: QuotePaymentMethod;
    reference?: string;
    note?: string;
    recordedBy: string;
    requestId: string;
  }): Promise<Record<string, unknown>> {
    const { data, error } = await this.supabase.rpc('record_quote_payment', {
      p_quote_id: input.quoteId,
      p_amount: input.amount,
      p_paid_at: input.paidAt,
      p_method: input.method,
      p_reference: input.reference ?? null,
      p_note: input.note ?? null,
      p_recorded_by: input.recordedBy,
      p_request_id: input.requestId,
    });
    if (error)
      this.fail('record', error, "Impossible d'enregistrer le paiement.");
    return (data ?? {}) as Record<string, unknown>;
  }

  async list(quoteId: string): Promise<QuotePaymentRow[]> {
    const raw: unknown = await this.supabase
      .from('quote_payments')
      .select(
        'id, devis_id, amount, currency, paid_at, method, reference, note, recorded_by, created_at',
      )
      .eq('devis_id', quoteId)
      .order('paid_at', { ascending: false });
    const { data, error } = raw as QueryResult<QuotePaymentRow[] | null>;
    if (error) this.fail('list', error, 'Impossible de lire les paiements.');
    return data ?? [];
  }

  private fail(
    context: string,
    error: PostgrestError,
    fallback: string,
  ): never {
    this.logger.error(
      `${context} (${error.code}): ${error.message}`,
      error.details,
    );
    if (error.code === 'P0002' || error.code === '23503') {
      throw new NotFoundException('Le devis est introuvable.');
    }
    if (['P0005', 'P0006', 'P0007', '23505'].includes(error.code)) {
      throw new ConflictException(error.message || fallback);
    }
    throw new InternalServerErrorException(fallback);
  }
}
