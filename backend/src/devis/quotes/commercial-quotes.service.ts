import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Column, StatutDevis } from 'src/domain';
import { ProjectsService } from 'src/projects/projects.service';
import {
  CommercialQuotesRepository,
  type GeneratedQuoteRecord,
} from './commercial-quotes.repository';
import type { CreateQuoteDto } from './dto/create-quote.dto';
import type { QuoteLineItemDto } from '../shared/dto/quote-line-item.dto';
import { QuoteDocumentService } from '../documents/quote-document.service';
import { QuoteTemplateService } from '../templates/quote-template.service';

@Injectable()
export class CommercialQuotesService {
  constructor(
    private readonly repository: CommercialQuotesRepository,
    private readonly templateService: QuoteTemplateService,
    private readonly documentService: QuoteDocumentService,
    private readonly projectsService: ProjectsService,
  ) {}

  async createForLead(
    leadId: string,
    dto: CreateQuoteDto,
    user: AuthenticatedUser,
  ) {
    const lead = await this.repository.findLeadById(leadId);
    if (!lead) {
      throw new NotFoundException(`Le lead "${leadId}" n'existe pas.`);
    }

    await this.projectsService.requireAccessibleProject(
      user.id,
      lead.project_id,
    );

    // Le lead doit être dans la colonne devis_a_envoyer pour pouvoir se voir créer un devis
    if (lead.lead_status !== Column.DEVIS_A_ENVOYER) {
      throw new ConflictException(
        'Le devis ne peut être créé que depuis la colonne « Préparer le devis ».',
      );
    }

    // --- 5. Vérification du statut du dernier devis ---
    const latestQuote = await this.repository.findLatestForLead(leadId);

    if (latestQuote && latestQuote.devis_status !== StatutDevis.REFUSE) {
      throw new ConflictException(
        `Impossible de créer un nouveau devis : le devis ${latestQuote.devis_number} est au statut "${latestQuote.devis_status}". Un devis doit être au statut REFUSÉ pour pouvoir en générer un nouveau.`,
      );
    }

    const template = await this.templateService.requireForProject(
      lead.project_id,
      user,
    );
    
    const lineItems = this.normalizeLineItems(dto.lineItems);
    const subtotalHt = this.money(
      lineItems.reduce(
        (total, item) => total + item.quantity * item.unitPriceHt,
        0,
      ),
    );
    const taxAmount = this.money(subtotalHt * (dto.taxRate / 100));
    const totalTtc = this.money(subtotalHt + taxAmount);
    const quoteId = randomUUID();
    const quoteNumber = `DEV-${new Date().getFullYear()}-${quoteId
      .slice(0, 8)
      .toUpperCase()}`;
    const createdAt = new Date();
    const validUntil = new Date(createdAt);
    validUntil.setUTCDate(validUntil.getUTCDate() + dto.validityDays);
    const documentPath = `${lead.project_id}/${lead.id}/${quoteId}.pdf`;
    const documentUrl = `/api/commercial/quotes/${quoteId}/document`;

    const pdf = await this.documentService.generate({
      quoteNumber,
      createdAt,
      validUntil,
      customer: {
        name: lead.full_name ?? 'Client',
        email: lead.email ?? '',
        phone: lead.phone ?? '',
      },
      subject: dto.subject.trim(),
      introduction: dto.introduction?.trim() ?? '',
      terms: dto.terms?.trim() ?? '',
      lineItems,
      taxRate: dto.taxRate,
      subtotalHt,
      taxAmount,
      totalTtc,
      template,
    });

    await this.repository.uploadDocument(documentPath, pdf);

    let quote: GeneratedQuoteRecord;
    try {
      quote = await this.repository.insertGeneratedQuote({
        id: quoteId,
        leadId: lead.id,
        number: quoteNumber,
        subject: dto.subject.trim(),
        currency: template.currency,
        taxRate: dto.taxRate,
        subtotalHt,
        taxAmount,
        totalTtc,
        validUntil: validUntil.toISOString(),
        lineItems,
        template,
        documentPath,
        documentUrl,
        createdBy: user.id,
        createdAt: createdAt.toISOString(),
      });
    } catch (error) {
      await this.repository.cleanupDocument(documentPath);
      throw error;
    }

    // Le devis est inséré en brouillon et n'a aucun effet sur le statut du lead :
    // seul le module kanban fait évoluer `lead_status`.
    return this.toView(quote);
  }

  async download(quoteId: string, user: AuthenticatedUser) {
    const quote = await this.repository.findDocumentByQuoteId(quoteId);
    if (!quote || !quote.document_path) {
      throw new NotFoundException('Le fichier du devis est introuvable.');
    }

    const relation = Array.isArray(quote.qualified_leads)
      ? quote.qualified_leads[0]
      : quote.qualified_leads;
    if (!relation) {
      throw new NotFoundException('Le lead associé au devis est introuvable.');
    }

    await this.projectsService.requireAccessibleProject(
      user.id,
      relation.project_id,
    );
    const content = await this.repository.downloadDocument(quote.document_path);

    return {
      content,
      filename: `devis-${quote.devis_number}.pdf`,
    };
  }

  private normalizeLineItems(items: QuoteLineItemDto[]): QuoteLineItemDto[] {
    return items.map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unitPriceHt: this.money(Number(item.unitPriceHt)),
    }));
  }

  private money(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private toView(quote: GeneratedQuoteRecord) {
    return {
      id: quote.id,
      leadId: quote.qualified_lead_id,
      number: quote.devis_number,
      status: quote.devis_status,
      amountHt: Number(quote.amount_ht),
      taxRate: Number(quote.tax_rate),
      amountTtc: Number(quote.amount_ttc),
      currency: quote.devise,
      validUntil: quote.valid_until,
      documentUrl: quote.pdf_url,
      fileName: `devis-${quote.devis_number}.pdf`,
      createdAt: quote.created_at,
    };
  }
}
