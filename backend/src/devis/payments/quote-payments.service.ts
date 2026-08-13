import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { QuotePaymentStatus, StatutDevis } from 'src/domain';
import { ProjectsService } from 'src/projects/projects.service';
import type { RecordQuotePaymentDto } from './dto/record-quote-payment.dto';
import {
  QuotePaymentsRepository,
  type QuotePaymentContext,
  type QuotePaymentRow,
} from './quote-payments.repository';

@Injectable()
export class QuotePaymentsService {
  constructor(
    private readonly repository: QuotePaymentsRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async record(
    quoteId: string,
    dto: RecordQuotePaymentDto,
    user: AuthenticatedUser,
  ) {
    const context = await this.requireAccessibleQuote(quoteId, user);
    if (![StatutDevis.SIGNE, StatutDevis.PAYE].includes(context.devis_status)) {
      throw new ConflictException(
        'Un paiement ne peut être enregistré que pour un devis signé.',
      );
    }

    await this.repository.record({
      quoteId,
      amount: dto.amount,
      paidAt: dto.paidAt,
      method: dto.method,
      reference: dto.reference?.trim() || undefined,
      note: dto.note?.trim() || undefined,
      recordedBy: user.id,
      requestId: dto.requestId,
    });

    return this.getSummary(quoteId, user);
  }

  async getSummary(quoteId: string, user: AuthenticatedUser) {
    const context = await this.requireAccessibleQuote(quoteId, user);
    const payments = await this.repository.list(quoteId);
    return this.toView(context, payments);
  }

  private async requireAccessibleQuote(
    quoteId: string,
    user: AuthenticatedUser,
  ) {
    const context = await this.repository.findContext(quoteId);
    if (!context) throw new NotFoundException('Le devis est introuvable.');
    const lead = Array.isArray(context.qualified_leads)
      ? context.qualified_leads[0]
      : context.qualified_leads;
    if (!lead) throw new NotFoundException('Le lead associé est introuvable.');
    await this.projectsService.requireAccessibleProject(
      user.id,
      lead.project_id,
    );
    return context;
  }

  private toView(context: QuotePaymentContext, rows: QuotePaymentRow[]) {
    const totalAmount = Number(context.amount_ttc ?? 0);
    const paidAmount = Number(context.paid_amount ?? 0);
    return {
      quoteId: context.id,
      currency: context.devise,
      totalAmount,
      paidAmount,
      remainingAmount: Math.max(0, totalAmount - paidAmount),
      status: context.payment_status ?? QuotePaymentStatus.UNPAID,
      payments: rows.map((row) => ({
        id: row.id,
        amount: Number(row.amount),
        currency: row.currency,
        paidAt: row.paid_at,
        method: row.method,
        reference: row.reference ?? undefined,
        note: row.note ?? undefined,
        createdAt: row.created_at,
      })),
    };
  }
}
