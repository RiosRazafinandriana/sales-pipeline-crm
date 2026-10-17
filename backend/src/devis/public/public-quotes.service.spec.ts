import { Column, StatutDevis } from 'src/domain';
import type { PublicQuoteRecord } from '../quotes/commercial-quotes.repository';
import { PublicQuotesService } from './public-quotes.service';

describe('PublicQuotesService', () => {
  const requestContext = {
    ip: '203.0.113.10',
    userAgent: 'Jest',
  };
  const quote: PublicQuoteRecord = {
    id: 'quote-id',
    qualified_lead_id: 'lead-id',
    devis_number: 'DEV-2026-001',
    amount_ht: 100,
    amount_ttc: 120,
    tax_rate: 20,
    devise: 'EUR',
    devis_status: StatutDevis.ENVOYE,
    valid_until: '2026-09-01T00:00:00.000Z',
    pdf_url: '/quote.pdf',
    document_path: 'project/lead/quote.pdf',
    created_at: '2026-08-07T08:00:00.000Z',
    public_token_hash: 'hash',
    public_token_expires_at: '2026-09-01T00:00:00.000Z',
    public_viewed_at: null,
    public_accepted_at: null,
    public_rejected_at: null,
    public_rejection_reason: null,
    qualified_leads: {
      id: 'lead-id',
      project_id: 'project-id',
      lead_status: 'devis_envoyé' as const,
      full_name: 'Client Test',
      email: 'client@example.com',
      phone: '+33600000000',
    },
  };

  function setup(firstConsultation: boolean) {
    const repository = {
      markPublicViewed: jest.fn().mockResolvedValue(firstConsultation),
      recordPublicDecision: jest.fn().mockResolvedValue({
        outcome: 'rejected',
        decidedAt: '2026-08-07T10:00:00.000Z',
      }),
    };
    const tokenResolver = {
      requireByToken: jest.fn().mockResolvedValue(quote),
    };
    return {
      repository,
      tokenResolver,
      service: new PublicQuotesService(
        repository as never,
        tokenResolver as never,
      ),
    };
  }

  it('expose immédiatement la date de première consultation', async () => {
    const context = setup(true);

    const result = await context.service.getQuoteByToken('public-token');

    expect(context.repository.markPublicViewed).toHaveBeenCalledWith(
      quote.id,
      expect.any(String),
    );
    expect(result.consultation.viewedAt).toEqual(expect.any(String));
  });

  it('conserve la date existante lorsque le devis a déjà été consulté', async () => {
    const existingViewedAt = '2026-08-07T09:00:00.000Z';
    const context = setup(false);
    context.tokenResolver.requireByToken.mockResolvedValue({
      ...quote,
      public_viewed_at: existingViewedAt,
    });

    const result = await context.service.getQuoteByToken('public-token');

    expect(result.consultation.viewedAt).toBe(existingViewedAt);
  });

  it('fait passer un lead relancé à répondu lors du refus public', async () => {
    const context = setup(false);
    const kanbanTransitions = {
      recordQuoteResponse: jest
        .fn()
        .mockResolvedValue({ success: true, alreadyProcessed: false }),
    };
    context.tokenResolver.requireByToken.mockResolvedValue({
      ...quote,
      qualified_leads: {
        id: 'lead-id',
        project_id: 'project-id',
        lead_status: Column.A_RELANCER,
        full_name: 'Client Test',
        email: 'client@example.com',
        phone: '+33600000000',
      },
    });
    const service = new PublicQuotesService(
      context.repository as never,
      context.tokenResolver as never,
      kanbanTransitions as never,
    );

    await service.reject('public-token', 'Budget reporté', requestContext);

    expect(kanbanTransitions.recordQuoteResponse).toHaveBeenCalledWith({
      idLead: 'lead-id',
      idQuote: quote.id,
      contenu: `Le client a refusé le devis ${quote.devis_number}. Motif : Budget reporté`,
    });
  });

  it('accepte le devis et conserve la transition métier existante', async () => {
    const context = setup(false);
    context.repository.recordPublicDecision.mockResolvedValue({
      outcome: 'accepted',
      decidedAt: '2026-08-07T10:30:00.000Z',
    });
    const kanbanTransitions = {
      recordAcceptedQuoteResponse: jest
        .fn()
        .mockResolvedValue({ success: true, alreadyProcessed: false }),
    };
    const service = new PublicQuotesService(
      context.repository as never,
      context.tokenResolver as never,
      kanbanTransitions as never,
    );

    const result = await service.accept('public-token', requestContext);

    expect(context.repository.recordPublicDecision).toHaveBeenCalledWith({
      quoteId: quote.id,
      decision: 'accept',
      decidedAt: expect.any(String),
      ip: requestContext.ip,
      userAgent: requestContext.userAgent,
    });
    expect(kanbanTransitions.recordAcceptedQuoteResponse).toHaveBeenCalledWith({
      idLead: 'lead-id',
      idQuote: quote.id,
      contenu: `Le client a accepté le devis ${quote.devis_number}.`,
    });
    expect(result.status).toBe(StatutDevis.SIGNE);
    expect(result.consultation.acceptedAt).toBe('2026-08-07T10:30:00.000Z');
  });

  it("ne rejoue pas la transition d'une acceptation idempotente", async () => {
    const context = setup(false);
    context.repository.recordPublicDecision.mockResolvedValue({
      outcome: 'already_accepted',
      decidedAt: '2026-08-07T10:30:00.000Z',
    });
    const kanbanTransitions = {
      recordAcceptedQuoteResponse: jest.fn(),
    };
    const service = new PublicQuotesService(
      context.repository as never,
      context.tokenResolver as never,
      kanbanTransitions as never,
    );

    await expect(
      service.accept('public-token', requestContext),
    ).resolves.toMatchObject({ status: StatutDevis.SIGNE });
    expect(
      kanbanTransitions.recordAcceptedQuoteResponse,
    ).not.toHaveBeenCalled();
  });

  it("refuse l'acceptation d'un devis déjà refusé", async () => {
    const context = setup(false);
    context.repository.recordPublicDecision.mockResolvedValue({
      outcome: 'rejected',
      decidedAt: '2026-08-07T10:30:00.000Z',
    });

    await expect(
      context.service.accept('public-token', requestContext),
    ).rejects.toThrow('Ce devis a déjà été refusé.');
  });

  it("conserve l'acceptation lorsque la synchronisation Kanban échoue", async () => {
    const context = setup(false);
    context.repository.recordPublicDecision.mockResolvedValue({
      outcome: 'accepted',
      decidedAt: '2026-08-07T10:30:00.000Z',
    });
    const kanbanTransitions = {
      recordAcceptedQuoteResponse: jest
        .fn()
        .mockRejectedValue(new Error('Kanban indisponible')),
    };
    const service = new PublicQuotesService(
      context.repository as never,
      context.tokenResolver as never,
      kanbanTransitions as never,
    );

    await expect(
      service.accept('public-token', requestContext),
    ).resolves.toMatchObject({
      status: StatutDevis.SIGNE,
      consultation: { acceptedAt: '2026-08-07T10:30:00.000Z' },
    });
  });
});
