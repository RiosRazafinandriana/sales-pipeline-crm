import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { StatutDevis } from 'src/domain';
import {
  CommercialQuotesRepository,
  type PublicQuoteRecord,
} from '../quotes/commercial-quotes.repository';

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
  constructor(
    private readonly repository: CommercialQuotesRepository,
  ) {}

  async getQuoteByToken(token: string): Promise<PublicQuoteView> {
    const quote = await this.requireByToken(token);
    const viewedAt = new Date().toISOString();
    const firstConsultation = await this.repository.markPublicViewed(
      quote.id,
      viewedAt,
    );
    return this.toView(
      firstConsultation
        ? { ...quote, public_viewed_at: viewedAt }
        : quote,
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

  async accept(token: string): Promise<PublicQuoteView> {
    const quote = await this.requireByToken(token);
    if (quote.devis_status === StatutDevis.SIGNE) {
      return this.toView(quote, token);
    }
    if (quote.devis_status === StatutDevis.REFUSE) {
      throw new ForbiddenException('Ce devis a déjà été refusé.');
    }
    await this.repository.markPublicAccepted(
      quote.id,
      new Date().toISOString(),
    );
    return this.toView({
      ...quote,
      devis_status: StatutDevis.SIGNE,
      public_accepted_at: new Date().toISOString(),
    }, token);
  }

  async reject(token: string, reason: string): Promise<PublicQuoteView> {
    const quote = await this.requireByToken(token);
    if (quote.devis_status === StatutDevis.REFUSE) {
      return this.toView(quote, token);
    }
    if (quote.devis_status === StatutDevis.SIGNE) {
      throw new ForbiddenException('Ce devis a déjà été accepté.');
    }
    await this.repository.markPublicRejected(
      quote.id,
      new Date().toISOString(),
      reason.trim(),
    );
    return this.toView({
      ...quote,
      devis_status: StatutDevis.REFUSE,
      public_rejected_at: new Date().toISOString(),
      public_rejection_reason: reason.trim(),
    }, token);
  }

  private async requireByToken(token: string) {
    const tokenHash = this.hashToken(token);
    const quote = await this.repository.findByPublicTokenHash(tokenHash);
    if (!quote) {
      throw new NotFoundException('Lien de devis invalide.');
    }

    if (quote.public_token_expires_at) {
      const expiresAt = new Date(quote.public_token_expires_at);
      if (!Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() < Date.now()) {
        throw new ForbiddenException('Ce lien de devis a expiré.');
      }
    }

    return quote;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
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
