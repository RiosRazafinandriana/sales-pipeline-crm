import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createHash, randomBytes } from 'node:crypto';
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
import {
  decryptPublicQuoteToken,
  encryptPublicQuoteToken,
} from './public-quote-token.crypto';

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
        'Le devis ne peut être créé que depuis la colonne « Devis à envoyer ».',
      );
    }

    // --- 5. Vérification du statut du dernier devis ---
    const latestQuote = await this.repository.findLatestForLead(leadId);

    if (latestQuote && latestQuote.devis_status !== StatutDevis.REFUSE) {
      throw new ConflictException(
        `Impossible de créer un nouveau devis : le devis ${latestQuote.devis_number} est au statut "${latestQuote.devis_status}". Un devis doit être au statut REFUSÉ pour pouvoir en générer un nouveau.`,
      );
    }

    const baseTemplate = await this.templateService.requireForProject(
      lead.project_id,
      user,
      dto.templateId,
    );
    const template = dto.design
      ? { ...baseTemplate, design: dto.design }
      : baseTemplate;
    const assets = await this.templateService.getDocumentAssets(template);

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
    const publicToken = randomBytes(24).toString('hex');
    const publicTokenHash = this.hashToken(publicToken);
    const publicTokenExpiresAt = validUntil.toISOString();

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
      assets,
    });

    await this.repository.uploadDocument(documentPath, pdf);

    let quote: GeneratedQuoteRecord;
    try {
      quote = await this.repository.insertGeneratedQuote({
        id: quoteId,
        leadId: lead.id,
        number: quoteNumber,
        subject: dto.subject.trim(),
        introduction: dto.introduction?.trim() ?? '',
        terms: dto.terms?.trim() ?? '',
        validityDays: dto.validityDays,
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
      await this.repository.updatePublicAccess(quote.id, {
        publicTokenHash,
        publicTokenEncrypted: encryptPublicQuoteToken(publicToken),
        publicTokenExpiresAt,
      });
    } catch (error) {
      await this.repository.cleanupDocument(documentPath);
      throw error;
    }

    // Le devis est inséré en brouillon et n'a aucun effet sur le statut du lead :
    // seul le module kanban fait évoluer `lead_status`.
    return this.toView(quote, `/devis/consult/${publicToken}`);
  }

  async updateDraft(
    quoteId: string,
    dto: CreateQuoteDto,
    user: AuthenticatedUser,
  ) {
    const current = await this.repository.findEditableById(quoteId);
    if (!current) throw new NotFoundException('Le devis est introuvable.');

    const lead = Array.isArray(current.qualified_leads)
      ? current.qualified_leads[0]
      : current.qualified_leads;
    if (!lead) {
      throw new NotFoundException('Le lead associé au devis est introuvable.');
    }
    await this.projectsService.requireAccessibleProject(
      user.id,
      lead.project_id,
    );
    if (current.devis_status !== StatutDevis.BROUILLON) {
      throw new ConflictException(
        'Ce devis a déjà été envoyé et ne peut plus être modifié.',
      );
    }

    const baseTemplate = await this.templateService.requireForProject(
      lead.project_id,
      user,
      dto.templateId,
    );
    const template = dto.design
      ? { ...baseTemplate, design: dto.design }
      : baseTemplate;
    const assets = await this.templateService.getDocumentAssets(template);
    const lineItems = this.normalizeLineItems(dto.lineItems);
    const subtotalHt = this.money(
      lineItems.reduce(
        (total, item) => total + item.quantity * item.unitPriceHt,
        0,
      ),
    );
    const taxAmount = this.money(subtotalHt * (dto.taxRate / 100));
    const totalTtc = this.money(subtotalHt + taxAmount);
    const validUntil = new Date();
    validUntil.setUTCDate(validUntil.getUTCDate() + dto.validityDays);
    const createdAt = new Date(current.created_at);
    const nextDocumentPath = `${lead.project_id}/${lead.id}/${quoteId}-${randomUUID().slice(0, 8)}.pdf`;

    const pdf = await this.documentService.generate({
      quoteNumber: current.devis_number,
      createdAt: Number.isNaN(createdAt.getTime()) ? new Date() : createdAt,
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
      assets,
    });

    await this.repository.uploadDocument(nextDocumentPath, pdf);
    let updated: GeneratedQuoteRecord | null = null;
    try {
      updated = await this.repository.updateDraft({
        quoteId,
        subject: dto.subject.trim(),
        introduction: dto.introduction?.trim() ?? '',
        terms: dto.terms?.trim() ?? '',
        validityDays: dto.validityDays,
        currency: template.currency,
        taxRate: dto.taxRate,
        subtotalHt,
        taxAmount,
        totalTtc,
        validUntil: validUntil.toISOString(),
        lineItems,
        template,
        documentPath: nextDocumentPath,
        documentUrl: `/api/commercial/quotes/${quoteId}/document`,
        updatedBy: user.id,
      });
      if (!updated) {
        throw new ConflictException(
          'Le devis vient d’être envoyé et ne peut plus être modifié.',
        );
      }
    } catch (error) {
      await this.repository.cleanupDocument(nextDocumentPath);
      throw error;
    }

    if (current.document_path !== nextDocumentPath) {
      await this.repository.cleanupDocument(current.document_path);
    }
    let publicUrl: string | undefined;
    if (current.public_token_encrypted) {
      try {
        publicUrl = `/devis/consult/${decryptPublicQuoteToken(current.public_token_encrypted)}`;
      } catch {
        publicUrl = undefined;
      }
    }
    return this.toView(updated, publicUrl);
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

  async getPublicLink(quoteId: string, user: AuthenticatedUser) {
    const quote = await this.repository.findPublicLinkByQuoteId(quoteId);
    if (!quote) {
      throw new NotFoundException('Le devis est introuvable.');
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

    if (quote.public_token_encrypted) {
      try {
        const token = decryptPublicQuoteToken(quote.public_token_encrypted);
        return { publicUrl: `/devis/consult/${token}` };
      } catch {
        // Une ancienne clé de chiffrement ne doit pas rendre le devis inutilisable.
        // Un nouveau lien sera généré et l'ancien token sera invalidé.
      }
    }

    // Les devis créés avant la persistance chiffrée reçoivent un nouveau lien.
    const token = randomBytes(24).toString('hex');
    const validUntil = new Date(quote.valid_until);
    if (Number.isNaN(validUntil.getTime())) {
      validUntil.setUTCDate(validUntil.getUTCDate() + 30);
    }
    await this.repository.updatePublicAccess(quote.id, {
      publicTokenHash: this.hashToken(token),
      publicTokenEncrypted: encryptPublicQuoteToken(token),
      publicTokenExpiresAt: validUntil.toISOString(),
    });

    return { publicUrl: `/devis/consult/${token}` };
  }

  async getPreview(quoteId: string, user: AuthenticatedUser) {
    const quote = await this.repository.findPublicQuoteById(quoteId);
    if (!quote) {
      throw new NotFoundException('Le devis est introuvable.');
    }

    const lead = Array.isArray(quote.qualified_leads)
      ? quote.qualified_leads[0]
      : quote.qualified_leads;
    if (!lead) {
      throw new NotFoundException('Le lead associé au devis est introuvable.');
    }

    await this.projectsService.requireAccessibleProject(
      user.id,
      lead.project_id,
    );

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
      documentUrl: `/api/commercial/quotes/${quote.id}/document`,
      fileName: `devis-${quote.devis_number}.pdf`,
      lead: {
        id: lead.id,
        name: lead.full_name ?? 'Client',
        email: lead.email ?? '',
        phone: lead.phone ?? '',
      },
      consultation: {
        viewedAt: quote.public_viewed_at,
        acceptedAt: quote.public_accepted_at,
        rejectedAt: quote.public_rejected_at,
        rejectionReason: quote.public_rejection_reason,
      },
      editable: quote.devis_status === StatutDevis.BROUILLON,
      editor: await this.getEditorData(quote.id),
    };
  }

  private async getEditorData(quoteId: string) {
    const quote = await this.repository.findEditableById(quoteId);
    if (!quote) return null;
    const snapshot =
      quote.template_snapshot && typeof quote.template_snapshot === 'object'
        ? quote.template_snapshot
        : null;
    return {
      templateId: quote.quote_template_id,
      templateSnapshot: snapshot,
      subject: quote.subject ?? '',
      introduction: quote.introduction ?? '',
      terms: quote.terms ?? '',
      validityDays: quote.validity_days ?? 30,
      lineItems: Array.isArray(quote.line_items) ? quote.line_items : [],
      design:
        snapshot && 'design' in snapshot
          ? ((snapshot as { design?: unknown }).design ?? null)
          : null,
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

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toView(quote: GeneratedQuoteRecord, publicUrl?: string) {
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
      publicUrl,
      fileName: `devis-${quote.devis_number}.pdf`,
      createdAt: quote.created_at,
    };
  }
}
