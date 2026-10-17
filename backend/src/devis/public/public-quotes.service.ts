import {
  ForbiddenException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { StatutDevis } from 'src/domain';
import type { RequestContext } from 'src/common/http/request-context.decorator';
import { KanbanTransitionService } from 'src/kanban/kanban-transition.service';
import {
  CommercialQuotesRepository,
  type PublicQuoteRecord,
} from '../quotes/commercial-quotes.repository';
import { PublicQuoteTokenResolver } from './public-quote-token.resolver';

type PublicQuoteView = {
  id: string;
  number: string;
  status: StatutDevis;
  amountHt: number;
  amountTtc: number;
  taxRate: number;
  currency: string;
  validUntil: string;
  createdAt: string;
  documentUrl: string;
  fileName: string;
  lead: {
    name: string;
    email: string;
    phone: string;
  };
  consultation: {
    viewedAt: string | null;
    acceptedAt: string | null;
    rejectedAt: string | null;
    rejectionReason: string | null;
  };
};

@Injectable()
export class PublicQuotesService {
  private readonly logger = new Logger(PublicQuotesService.name);

  constructor(
    private readonly repository: CommercialQuotesRepository,
    private readonly tokenResolver: PublicQuoteTokenResolver,
    @Optional()
    private readonly kanbanTransitions?: KanbanTransitionService,
  ) {}

  async getQuoteByToken(token: string): Promise<PublicQuoteView> {
    const quote = await this.requireByToken(token);
    const viewedAt = new Date().toISOString();
    const firstConsultation = await this.repository.markPublicViewed(
      quote.id,
      viewedAt,
    );
    return this.toView(
      firstConsultation ? { ...quote, public_viewed_at: viewedAt } : quote,
      token,
    );
  }

  async download(token: string) {
    const quote = await this.requireByToken(token);
    const content = await this.repository.downloadDocument(quote.document_path);
    return {
      content,
      filename: `devis-${quote.devis_number}.pdf`,
    };
  }

  async accept(
    token: string,
    context: RequestContext,
  ): Promise<PublicQuoteView> {
    const quote = await this.requireByToken(token);
    const acceptedAt = new Date().toISOString();
    const result = await this.repository.recordPublicDecision({
      quoteId: quote.id,
      decision: 'accept',
      decidedAt: acceptedAt,
      ip: context.ip,
      userAgent: context.userAgent,
    });

    if (result.outcome === 'rejected') {
      throw new ForbiddenException('Ce devis a déjà été refusé.');
    }

    const effectiveAt = result.decidedAt ?? acceptedAt;
    if (result.outcome === 'accepted') {
      await this.recordAcceptedQuoteResponse(quote);
    }

    return this.toView(
      {
        ...quote,
        devis_status:
          quote.devis_status === StatutDevis.PAYE
            ? StatutDevis.PAYE
            : StatutDevis.SIGNE,
        public_accepted_at: effectiveAt,
        public_rejected_at: null,
        public_rejection_reason: null,
        signed_at: quote.signed_at ?? effectiveAt,
      },
      token,
    );
  }

  async reject(
    token: string,
    reason: string,
    context: RequestContext,
  ): Promise<PublicQuoteView> {
    const quote = await this.requireByToken(token);
    const rejectedAt = new Date().toISOString();
    const trimmedReason = reason.trim();
    const result = await this.repository.recordPublicDecision({
      quoteId: quote.id,
      decision: 'reject',
      decidedAt: rejectedAt,
      rejectionReason: trimmedReason,
      ip: context.ip,
      userAgent: context.userAgent,
    });

    if (
      result.outcome === 'accepted' ||
      result.outcome === 'already_accepted'
    ) {
      throw new ForbiddenException('Ce devis a déjà été accepté.');
    }

    const effectiveAt = result.decidedAt ?? rejectedAt;
    const effectiveReason =
      result.outcome === 'already_rejected'
        ? (quote.public_rejection_reason ?? trimmedReason)
        : trimmedReason;
    if (result.outcome === 'rejected') {
      await this.recordQuoteResponse(
        quote,
        `Le client a refusé le devis ${quote.devis_number}. Motif : ${trimmedReason}`,
      );
    }

    return this.toView(
      {
        ...quote,
        devis_status: StatutDevis.REFUSE,
        public_rejected_at: effectiveAt,
        public_rejection_reason: effectiveReason,
      },
      token,
    );
  }

  private async recordAcceptedQuoteResponse(
    quote: PublicQuoteRecord,
  ): Promise<void> {
    const lead = Array.isArray(quote.qualified_leads)
      ? quote.qualified_leads[0]
      : quote.qualified_leads;
    if (!lead || !this.kanbanTransitions) return;

    try {
      await this.kanbanTransitions.recordAcceptedQuoteResponse({
        idLead: lead.id,
        idQuote: quote.id,
        contenu: `Le client a accepté le devis ${quote.devis_number}.`,
      });
    } catch (error) {
      this.logger.error(
        `Devis ${quote.id} accepté mais transition Kanban impossible.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private requireByToken(token: string): Promise<PublicQuoteRecord> {
    return this.tokenResolver.requireByToken(token);
  }

  private async recordQuoteResponse(
    quote: PublicQuoteRecord,
    content: string,
  ): Promise<void> {
    const lead = Array.isArray(quote.qualified_leads)
      ? quote.qualified_leads[0]
      : quote.qualified_leads;
    if (!lead || !this.kanbanTransitions) return;

    try {
      await this.kanbanTransitions.recordQuoteResponse({
        idLead: lead.id,
        idQuote: quote.id,
        contenu: content,
      });
    } catch (error) {
      this.logger.error(
        `Réponse publique enregistrée mais transition Kanban impossible pour ${lead.id}.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private toView(quote: PublicQuoteRecord, token: string): PublicQuoteView {
    const lead = Array.isArray(quote.qualified_leads)
      ? quote.qualified_leads[0]
      : quote.qualified_leads;

    return {
      id: quote.id,
      number: quote.devis_number,
      status: quote.devis_status,
      amountHt: Number(quote.amount_ht),
      amountTtc: Number(quote.amount_ttc),
      taxRate: Number(quote.tax_rate),
      currency: quote.devise,
      validUntil: quote.valid_until,
      createdAt: quote.created_at,
      documentUrl: `/api/public/quotes/${token}/document`,
      fileName: `devis-${quote.devis_number}.pdf`,
      lead: {
        name: lead?.full_name ?? 'Client',
        email: lead?.email ?? '',
        phone: lead?.phone ?? '',
      },
      consultation: {
        viewedAt: quote.public_viewed_at,
        acceptedAt: quote.public_accepted_at,
        rejectedAt: quote.public_rejected_at,
        rejectionReason: quote.public_rejection_reason,
      },
    };
  }
}
