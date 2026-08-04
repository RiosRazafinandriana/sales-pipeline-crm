import { ConflictException } from '@nestjs/common';
import { Column, StatutDevis } from 'src/domain';
import type { InsertGeneratedQuote } from './commercial-quotes.repository';
import { CommercialQuotesService } from './commercial-quotes.service';
import type { QuoteTemplateView } from '../templates/quote-template.service';

describe('CommercialQuotesService', () => {
  const originalTokenKey = process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY =
      'test-only-public-quote-token-encryption-key';
  });
  afterAll(() => {
    if (originalTokenKey === undefined) {
      delete process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY;
    } else {
      process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY = originalTokenKey;
    }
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
    logoUrl: null,
    coverImageUrl: null,
    updatedAt: new Date().toISOString(),
  };

  function setup() {
    const repository = {
      findLeadById: jest.fn().mockResolvedValue(lead),
      findLatestForLead: jest.fn().mockResolvedValue(null), // <-- Mis à jour ici
      findPublicQuoteById: jest.fn(),
      markPublicViewed: jest.fn(),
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
      getDocumentAssets: jest.fn().mockResolvedValue({}),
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

  it('refuse une création hors de la colonne devis à envoyer', async () => {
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
      devis_status: 'en_attente', // Ou 'brouillon', 'valide', etc.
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

  it('prévisualise le devis sans enregistrer de consultation client', async () => {
    const context = setup();
    context.repository.findPublicQuoteById.mockResolvedValue({
      id: 'quote-id',
      qualified_lead_id: lead.id,
      devis_number: 'DEV-2026-PREVIEW',
      amount_ht: 200,
      amount_ttc: 240,
      tax_rate: 20,
      devise: 'EUR',
      devis_status: 'brouillon',
      valid_until: new Date(Date.now() + 86_400_000).toISOString(),
      pdf_url: '/api/commercial/quotes/quote-id/document',
      document_path: 'project-id/lead-id/quote-id.pdf',
      created_at: new Date().toISOString(),
      public_viewed_at: null,
      public_accepted_at: null,
      public_rejected_at: null,
      public_rejection_reason: null,
      qualified_leads: {
        project_id: lead.project_id,
        full_name: lead.full_name,
        email: lead.email,
        phone: lead.phone,
      },
    });

    const result = await context.service.getPreview('quote-id', user);

    expect(result.number).toBe('DEV-2026-PREVIEW');
    expect(context.repository.markPublicViewed).not.toHaveBeenCalled();
    expect(context.projectsService.requireAccessibleProject).toHaveBeenCalledWith(
      user.id,
      lead.project_id,
    );
  });
});
