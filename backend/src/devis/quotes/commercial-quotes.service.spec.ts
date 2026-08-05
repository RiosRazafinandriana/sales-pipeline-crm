import { ConflictException } from '@nestjs/common';
import { Column, StatutDevis } from 'src/domain';
import type { InsertGeneratedQuote } from './commercial-quotes.repository';
import { CommercialQuotesService } from './commercial-quotes.service';
import type { QuoteTemplateView } from '../templates/quote-template.service';

describe('CommercialQuotesService', () => {
  const previousQuoteTokenKey = process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY =
      'test-quote-token-encryption-key-000000';
  });

  afterAll(() => {
    process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY = previousQuoteTokenKey;
  });

  const user = { id: 'user-id', email: 'commercial@example.com' };
  const lead = {
    id: 'lead-id',
    project_id: 'project-id',
    full_name: 'Client Démo',
    email: 'client@example.com',
    phone: '+33600000000',
    lead_status: Column.DEVIS_A_ENVOYER,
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
      findLatestForLead: jest.fn().mockResolvedValue(null),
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
      updatePublicAccess: jest.fn().mockResolvedValue(undefined),
      cleanupDocument: jest.fn().mockResolvedValue(undefined),
    };
    const templateService = {
      requireForProject: jest.fn().mockResolvedValue(template),
      getDocumentAssets: jest.fn().mockResolvedValue({
        logo: undefined,
        cover: undefined,
        logoType: 'png',
        coverType: 'png',
      }),
    };
    const documentService = {
      generate: jest.fn().mockResolvedValue(Buffer.from('%PDF-test')),
    };
    const projectsService = {
      requireAccessibleProject: jest
        .fn()
        .mockResolvedValue({ id: 'project-id' }),
    };
    const service = new CommercialQuotesService(
      repository as never,
      templateService as never,
      documentService as never,
      projectsService as never,
    );

    return {
      service,
      repository,
      templateService,
      documentService,
      projectsService,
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

  it('génère et sauvegarde le devis sans toucher au statut du lead', async () => {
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
    expect(result).toEqual(
      expect.objectContaining({
        leadId: 'lead-id',
        amountHt: 200,
        amountTtc: 240,
      }),
    );
  });

  it('refuse une création hors de la colonne préparer le devis', async () => {
    const context = setup();
    context.repository.findLeadById.mockResolvedValue({
      ...lead,
      lead_status: Column.NOUVEAU,
    });

    await expect(
      context.service.createForLead('lead-id', dto, user),
    ).rejects.toThrow(ConflictException);
    expect(context.repository.uploadDocument).not.toHaveBeenCalled();
  });

  it('refuse la création si le dernier devis n’est pas refusé', async () => {
    const context = setup();
    context.repository.findLatestForLead.mockResolvedValue({
      id: 'existing-quote-id',
      devis_number: 'DEV-2026-0001',
      devis_status: StatutDevis.BROUILLON,
    });

    await expect(
      context.service.createForLead('lead-id', dto, user),
    ).rejects.toThrow(ConflictException);
    expect(context.repository.uploadDocument).not.toHaveBeenCalled();
  });

  it('autorise la création si le dernier devis est au statut refusé', async () => {
    const context = setup();
    context.repository.findLatestForLead.mockResolvedValue({
      id: 'existing-quote-id',
      devis_number: 'DEV-2026-0001',
      devis_status: StatutDevis.REFUSE,
    });

    const result = await context.service.createForLead('lead-id', dto, user);

    expect(context.repository.uploadDocument).toHaveBeenCalledTimes(1);
    expect(result).toBeDefined();
  });
});
