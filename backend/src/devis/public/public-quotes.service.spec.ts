import { StatutDevis } from 'src/domain';
import type { PublicQuoteRecord } from '../quotes/commercial-quotes.repository';
import { PublicQuotesService } from './public-quotes.service';

describe('PublicQuotesService', () => {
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
      project_id: 'project-id',
      full_name: 'Client Test',
      email: 'client@example.com',
      phone: '+33600000000',
    },
  };

  function setup(firstConsultation: boolean) {
    const repository = {
      findByPublicTokenHash: jest.fn().mockResolvedValue(quote),
      markPublicViewed: jest.fn().mockResolvedValue(firstConsultation),
    };
    return {
      repository,
      service: new PublicQuotesService(repository as never),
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
    context.repository.findByPublicTokenHash.mockResolvedValue({
      ...quote,
      public_viewed_at: existingViewedAt,
    });

    const result = await context.service.getQuoteByToken('public-token');

    expect(result.consultation.viewedAt).toBe(existingViewedAt);
  });
});
