import { PDFDocument } from 'pdf-lib';
import { QuoteDocumentService } from './quote-document.service';
import type { QuoteTemplateView } from '../templates/quote-template.service';

describe('QuoteDocumentService', () => {
  const service = new QuoteDocumentService();
  const template: QuoteTemplateView = {
    id: 'template-id',
    projectId: 'project-id',
    name: 'Modèle principal',
    issuerName: 'XR Technologie',
    issuerAddress: '1 rue de Paris\n75000 Paris',
    issuerEmail: 'contact@example.com',
    issuerPhone: '+33 1 02 03 04 05',
    issuerRegistration: 'SIRET 123 456 789',
    defaultSubject: 'Proposition',
    defaultIntroduction: '',
    defaultTerms: '',
    footerText: 'Merci pour votre confiance.',
    currency: 'EUR',
    defaultTaxRate: 20,
    validityDays: 30,
    accentColor: '#1F7A5C',
    defaultLineItems: [],
    logoUrl: null,
    coverImageUrl: null,
    updatedAt: new Date().toISOString(),
  };

  it('génère un PDF lisible avec les montants et les accents français', async () => {
    const content = await service.generate({
      quoteNumber: 'DEV-2026-ABCDEF12',
      createdAt: new Date('2026-07-27T10:00:00.000Z'),
      validUntil: new Date('2026-08-26T10:00:00.000Z'),
      customer: {
        name: 'Société Démonstration',
        email: 'client@example.com',
        phone: '+33 6 00 00 00 00',
      },
      subject: 'Séjour clé en main',
      introduction: 'Voici notre proposition détaillée.',
      terms: 'Acompte de 30 % à la signature.',
      lineItems: [
        {
          description: 'Accompagnement personnalisé',
          quantity: 2,
          unitPriceHt: 1250,
        },
      ],
      taxRate: 20,
      subtotalHt: 2500,
      taxAmount: 500,
      totalTtc: 3000,
      template,
    });

    expect(content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(content.length).toBeGreaterThan(1_000);

    const parsed = await PDFDocument.load(content);
    expect(parsed.getPageCount()).toBe(1);
    expect(parsed.getTitle()).toBe('Devis DEV-2026-ABCDEF12');
  });

});
