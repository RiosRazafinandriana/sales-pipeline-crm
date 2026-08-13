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
      findEditableById: jest.fn().mockResolvedValue(null),
      updateDraft: jest.fn(),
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

  it('régénère le PDF et met à jour un devis encore en brouillon', async () => {
    const context = setup();
    const current = {
      id: 'quote-id',
      qualified_lead_id: lead.id,
      devis_number: 'DEV-2026-TEST',
      devis_status: StatutDevis.BROUILLON,
      document_path: 'project-id/lead-id/old.pdf',
      created_at: '2026-08-12T08:00:00.000Z',
      public_token_encrypted: null,
      qualified_leads: lead,
    };
    context.repository.findEditableById.mockResolvedValue(current);
    context.repository.updateDraft.mockImplementation((input) =>
      Promise.resolve({
        id: input.quoteId,
        qualified_lead_id: lead.id,
        devis_number: current.devis_number,
        amount_ht: input.subtotalHt,
        amount_ttc: input.totalTtc,
        tax_rate: input.taxRate,
        devise: input.currency,
        devis_status: StatutDevis.BROUILLON,
        valid_until: input.validUntil,
        pdf_url: input.documentUrl,
        document_path: input.documentPath,
        created_at: current.created_at,
      }),
    );

    const result = await context.service.updateDraft('quote-id', dto, user);

    expect(context.repository.updateDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        quoteId: 'quote-id',
        subtotalHt: 200,
        totalTtc: 240,
        updatedBy: user.id,
      }),
    );
    expect(context.repository.cleanupDocument).toHaveBeenCalledWith(
      current.document_path,
    );
    expect(result).toEqual(expect.objectContaining({ id: 'quote-id', amountTtc: 240 }));
  });

  it('refuse de modifier un devis qui a déjà été envoyé', async () => {
    const context = setup();
    context.repository.findEditableById.mockResolvedValue({
      id: 'quote-id',
      devis_status: StatutDevis.ENVOYE,
      qualified_leads: lead,
    });

    await expect(
      context.service.updateDraft('quote-id', dto, user),
    ).rejects.toThrow(ConflictException);
    expect(context.repository.uploadDocument).not.toHaveBeenCalled();
    expect(context.repository.updateDraft).not.toHaveBeenCalled();
  });
});
