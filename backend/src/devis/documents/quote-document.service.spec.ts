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

  /** Base commune aux cas de pagination, seules les lignes varient. */
  function quoteWith(lineCount: number) {
    const lineItems = Array.from({ length: lineCount }, (_, index) => ({
      description: `Prestation ${index + 1} : accompagnement, ateliers et suivi`,
      quantity: 1,
      unitPriceHt: 950,
    }));
    const subtotalHt = lineItems.length * 950;

    return {
      quoteNumber: 'DEV-2026-ABCDEF12',
      createdAt: new Date('2026-07-27T10:00:00.000Z'),
      validUntil: new Date('2026-08-26T10:00:00.000Z'),
      customer: {
        name: 'Société Démonstration',
        email: 'client@example.com',
        phone: '+33 6 00 00 00 00',
      },
      subject: 'Séjour clé en main',
      introduction: '',
      terms: 'Acompte de 30 % à la signature.',
      lineItems,
      taxRate: 20,
      subtotalHt,
      taxAmount: subtotalHt * 0.2,
      totalTtc: subtotalHt * 1.2,
      template,
    };
  }

  it('pagine un devis long au lieu de le tronquer ou de le refuser', async () => {
    const parsed = await PDFDocument.load(
      await service.generate(quoteWith(40)),
    );

    expect(parsed.getPageCount()).toBeGreaterThan(1);
  });

  it('accepte un devis très long sans lever', async () => {
    // Le devis n'est plus contraint à une page : une centaine de lignes doit
    // produire un document, pas une erreur.
    await expect(service.generate(quoteWith(100))).resolves.toBeInstanceOf(
      Buffer,
    );
  });

  it('respecte le nombre de pages du modèle visuel personnalisé', async () => {
    const input = quoteWith(1);
    const designedTemplate: QuoteTemplateView = {
      ...template,
      design: {
        version: 1,
        pages: [1, 2].map((pageNumber) => ({
          id: `00000000-0000-4000-8000-00000000000${pageNumber}`,
          name: `Page ${pageNumber}`,
          elements: [
            {
              id: `10000000-0000-4000-8000-00000000000${pageNumber}`,
              parentId: `30000000-0000-4000-8000-00000000000${pageNumber}`,
              kind: 'heading',
              x: 55,
              y: 55,
              width: 684,
              height: 80,
              content:
                pageNumber === 1
                  ? 'DEVIS {{quote_number}}'
                  : 'Conditions {{client_name}}',
              level: 1,
              style: { color: '#1F7A5C', fontSize: 30 },
            },
            {
              id: `20000000-0000-4000-8000-00000000000${pageNumber}`,
              kind: 'line',
              x: 55,
              y: 170,
              width: 300,
              height: 80,
              style: {
                borderColor: '#C0392B',
                borderWidth: 4,
                lineDirection: pageNumber === 1 ? 'ascending' : 'descending',
              },
            },
            {
              id: `30000000-0000-4000-8000-00000000000${pageNumber}`,
              kind: 'container',
              x: 35,
              y: 35,
              width: 720,
              height: 250,
              style: {
                backgroundColor: '#F8FAF9',
                borderColor: '#9EAEA5',
                borderWidth: 1,
              },
            },
          ],
        })),
      },
    };

    const parsed = await PDFDocument.load(
      await service.generate({ ...input, template: designedTemplate }),
    );

    expect(parsed.getPageCount()).toBe(2);
    expect(parsed.getTitle()).toBe('Devis DEV-2026-ABCDEF12');
  });
});
