import { ConflictException } from '@nestjs/common';
import { LeadStatus } from 'src/domain/state/lead-status.enum';
import type { InsertGeneratedQuote } from './commercial-quotes.repository';
import { CommercialQuotesService } from './commercial-quotes.service';
import { StatutDevis } from './quote.constants';
import type { QuoteTemplateView } from '../templates/quote-template.service';

describe('CommercialQuotesService', () => {
  const user = { id: 'user-id', email: 'commercial@example.com' };
  const lead = {
    id: 'lead-id',
    project_id: 'project-id',
    full_name: 'Client Démo',
    email: 'client@example.com',
    phone: '+33600000000',
    lead_status: LeadStatus.INTERESSE,
  };
  const template: QuoteTemplateView = {
    id: 'template-id',
    projectId: 'project-id',
    name: 'Modèle',
    issuerName: 'Entreprise',
    issuerAddress: 'Paris',
    issuerEmail: 'contact@example.com',
    issuerPhone: '0102030405',
    issuerRegistration: '',
    defaultSubject: 'Proposition',
    defaultIntroduction: '',
    defaultTerms: '',
    footerText: '',
    currency: 'EUR',
    defaultTaxRate: 20,
    validityDays: 30,
    accentColor: '#1F7A5C',
    defaultLineItems: [],
    updatedAt: new Date().toISOString(),
  };

  function setup() {
    const repository = {
      findLeadById: jest.fn().mockResolvedValue(lead),
      findDraftForLead: jest.fn().mockResolvedValue(null),
      uploadDocument: jest.fn().mockResolvedValue(undefined),
      insertGeneratedQuote: jest
        .fn()
        .mockImplementation((input: InsertGeneratedQuote) =>
          Promise.resolve({
            id: input.id,
            qualified_lead_id: input.leadId,
            devis_number: input.number,
            amount_ht: input.subtotalHt,
            amount_ttc: input.totalTtc,
            tax_rate: input.taxRate,
            devise: input.currency,
            devis_status: 'brouillon',
            valid_until: input.validUntil,
            pdf_url: input.documentUrl,
            document_path: input.documentPath,
            created_at: input.createdAt,
          }),
        ),
      cleanupDocument: jest.fn().mockResolvedValue(undefined),
      cleanupGeneratedQuote: jest.fn().mockResolvedValue(undefined),
    };
    const templateService = {
      requireForProject: jest.fn().mockResolvedValue(template),
    };
    const documentService = {
      generate: jest.fn().mockResolvedValue(Buffer.from('%PDF-test')),
    };
    const projectsService = {
      requireAccessibleProject: jest
        .fn()
        .mockResolvedValue({ id: 'project-id' }),
    };
    const leadLifecycle = {
      recordQuoteStatus: jest.fn().mockResolvedValue({ changed: true }),
    };
    const service = new CommercialQuotesService(
      repository as never,
      templateService as never,
      documentService as never,
      projectsService as never,
      leadLifecycle as never,
    );

    return {
      service,
      repository,
      templateService,
      documentService,
      projectsService,
      leadLifecycle,
    };
  }

  const dto = {
    subject: 'Proposition Client Démo',
    introduction: 'Bonjour',
    terms: 'Validité 30 jours',
    taxRate: 20,
    validityDays: 30,
    lineItems: [{ description: 'Prestation', quantity: 2, unitPriceHt: 100 }],
  };

  it('génère, sauvegarde puis fait transiter le lead par le lifecycle', async () => {
    const context = setup();

    const result = await context.service.createForLead('lead-id', dto, user);

    expect(context.repository.uploadDocument).toHaveBeenCalledTimes(1);
    expect(context.repository.insertGeneratedQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        leadId: 'lead-id',
        subtotalHt: 200,
        taxAmount: 40,
        totalTtc: 240,
      }),
    );
    // Le devis part en brouillon : le lead doit suivre la dérivation
    // brouillon -> devis_a_envoyer, décidée par la couche domaine.
    expect(context.leadLifecycle.recordQuoteStatus).toHaveBeenCalledWith({
      leadId: 'lead-id',
      quoteStatus: StatutDevis.BROUILLON,
      actor: user,
    });
    expect(result).toEqual(
      expect.objectContaining({
        leadId: 'lead-id',
        amountHt: 200,
        amountTtc: 240,
      }),
    );
  });

  it('nettoie le devis et le PDF si la transition métier échoue', async () => {
    const context = setup();
    context.leadLifecycle.recordQuoteStatus.mockRejectedValue(
      new ConflictException('transition refusée'),
    );

    await expect(
      context.service.createForLead('lead-id', dto, user),
    ).rejects.toThrow(ConflictException);
    expect(context.repository.cleanupGeneratedQuote).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringMatching(/^project-id\/lead-id\/.+\.pdf$/),
    );
  });

  it('refuse une création hors de la colonne préparer le devis', async () => {
    const context = setup();
    context.repository.findLeadById.mockResolvedValue({
      ...lead,
      lead_status: LeadStatus.NOUVEAU,
    });

    await expect(
      context.service.createForLead('lead-id', dto, user),
    ).rejects.toThrow(ConflictException);
    expect(context.repository.uploadDocument).not.toHaveBeenCalled();
  });
});
