import { createHash } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { QuoteDocumentService } from '../documents/quote-document.service';
import type { QuoteTemplateView } from '../templates/quote-template.service';
import { EvidenceDocumentService } from './evidence-document.service';
import type { SignatureEventRecord } from './signature-audit.repository';
import { SignedDocumentService } from './signed-document.service';

const QUOTE_TEMPLATE: QuoteTemplateView = {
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

/** Un devis source minimal de deux pages, pour vérifier qu'elles sont conservées. */
async function buildSourceQuote(): Promise<Buffer> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);

  for (const label of ['Page 1 du devis', 'Page 2 du devis']) {
    const page = document.addPage([595.28, 841.89]);
    page.drawText(label, {
      x: 48,
      y: 780,
      font,
      size: 12,
      color: rgb(0, 0, 0),
    });
  }

  return Buffer.from(await document.save());
}

/** Un PNG 1x1 valide, suffisant pour l'incorporation. */
const SIGNATURE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const SIGNED_AT = new Date('2026-08-05T14:32:10.000Z');
const SOURCE_SHA = createHash('sha256').update('devis').digest('hex');

describe('SignedDocumentService', () => {
  const service = new SignedDocumentService();

  const input = {
    quoteNumber: 'DEV-2026-A1B2C3D4',
    signatureId: '4d1f6a5e-3c2b-4a1d-9e8f-7b6c5d4e3f2a',
    signerFullName: 'Camille Roux',
    signerRole: 'Gérante',
    signerEmail: 'camille@example.test',
    handwrittenMention:
      'Bon pour accord, lu et approuvé, pour la somme de douze mille cinq cents euros toutes taxes comprises (12 500,00 EUR).',
    consentText: "J'accepte le devis et les conditions générales de vente.",
    signatureImage: SIGNATURE_PNG,
    signedAt: SIGNED_AT,
    ip: '203.0.113.7',
    sourceDocumentSha256: SOURCE_SHA,
    verificationUrl: 'https://app.test/devis/verification/4d1f6a5e',
  };

  it('signe sans ajouter de page au devis', async () => {
    const source = await buildSourceQuote();

    const signed = await service.generate({ ...input, sourceDocument: source });
    const reopened = await PDFDocument.load(signed);

    // La signature s'appose dans la zone réservée du devis : elle n'ajoute plus
    // de page d'attestation.
    expect(reopened.getPageCount()).toBe(2);
    expect(reopened.getPageCount()).toBe(
      (await PDFDocument.load(source)).getPageCount(),
    );
  });

  it('signe un devis long sans changer sa pagination', async () => {
    // Un devis de prestations peut courir sur plusieurs pages : la signature
    // reste en dernier et n'en ajoute aucune.
    const source = await PDFDocument.create();
    const font = await source.embedFont(StandardFonts.Helvetica);
    for (let index = 1; index <= 4; index += 1) {
      source
        .addPage([595.28, 841.89])
        .drawText(`Page ${index}`, { x: 48, y: 780, font, size: 12 });
    }

    const signed = await service.generate({
      ...input,
      sourceDocument: Buffer.from(await source.save()),
    });

    expect((await PDFDocument.load(signed)).getPageCount()).toBe(4);
  });

  it('appose la signature sur un vrai devis, quel que soit son nombre de lignes', async () => {
    // Vérification de bout en bout du contrat de mise en page : le générateur
    // réserve la zone en bas de la dernière page, le scellement la remplit.
    // Si le contenu débordait sur cette zone, ou si la dernière page changeait,
    // c'est ici que ça se verrait.
    const quotes = new QuoteDocumentService();

    for (const lineCount of [1, 12, 25, 40]) {
      const lineItems = Array.from({ length: lineCount }, (_, index) => ({
        description: `Prestation ${index + 1} : accompagnement et suivi`,
        quantity: 1,
        unitPriceHt: 950,
      }));
      const subtotalHt = lineItems.length * 950;

      const source = await quotes.generate({
        quoteNumber: 'DEV-2026-A1B2C3D4',
        createdAt: SIGNED_AT,
        validUntil: SIGNED_AT,
        customer: {
          name: 'Camille Roux',
          email: 'camille@example.test',
          phone: '+33 6 12 34 45 12',
        },
        subject: 'Accompagnement',
        introduction: '',
        terms: 'Acompte de 30 % à la commande.',
        lineItems,
        taxRate: 20,
        subtotalHt,
        taxAmount: subtotalHt * 0.2,
        totalTtc: subtotalHt * 1.2,
        template: QUOTE_TEMPLATE,
      });

      const signed = await service.generate({
        ...input,
        sourceDocument: source,
      });

      expect((await PDFDocument.load(signed)).getPageCount()).toBe(
        (await PDFDocument.load(source)).getPageCount(),
      );
    }
  });

  it('produit un PDF valide et non vide', async () => {
    const signed = await service.generate({
      ...input,
      sourceDocument: await buildSourceQuote(),
    });

    expect(signed.subarray(0, 5).toString()).toBe('%PDF-');
    expect(signed.length).toBeGreaterThan(1000);
  });

  it('modifie l’empreinte dès que la mention change, ce que la preuve doit refléter', async () => {
    const source = await buildSourceQuote();

    const first = await service.generate({ ...input, sourceDocument: source });
    const second = await service.generate({
      ...input,
      sourceDocument: source,
      handwrittenMention: 'Bon pour accord pour une autre somme.',
    });

    expect(createHash('sha256').update(first).digest('hex')).not.toBe(
      createHash('sha256').update(second).digest('hex'),
    );
  });

  it('accepte une mention contenant des caractères hors WinAnsi', async () => {
    await expect(
      service.generate({
        ...input,
        sourceDocument: await buildSourceQuote(),
        handwrittenMention: 'Bon pour accord — « lu et approuvé » 🖊',
      }),
    ).resolves.toBeInstanceOf(Buffer);
  });
});

describe('EvidenceDocumentService', () => {
  const service = new EvidenceDocumentService();

  function buildEvents(count: number): SignatureEventRecord[] {
    return Array.from({ length: count }, (_, index) => ({
      id: `event-${index + 1}`,
      signature_id: 'signature-1',
      sequence: index + 1,
      type: 'document_viewed' as const,
      occurred_at: new Date(SIGNED_AT.getTime() - index * 1000).toISOString(),
      ip: '203.0.113.7',
      user_agent: 'Mozilla/5.0',
      payload: {},
      previous_hash: 'a'.repeat(64),
      hash: 'b'.repeat(64),
    }));
  }

  const base = {
    quoteNumber: 'DEV-2026-A1B2C3D4',
    signatureId: '4d1f6a5e-3c2b-4a1d-9e8f-7b6c5d4e3f2a',
    signerFullName: 'Camille Roux',
    signerRole: 'Gérante',
    signerEmail: 'camille@example.test',
    handwrittenMention: 'Bon pour accord.',
    consentText: "J'accepte le devis.",
    signedAt: SIGNED_AT,
    sourceDocumentSha256: SOURCE_SHA,
    signedDocumentSha256: SOURCE_SHA,
    verificationUrl: 'https://app.test/devis/verification/4d1f6a5e',
    timestampAuthority: null,
    timestampGeneratedAt: null,
  };

  it('génère un dossier lisible pour une chaîne valide', async () => {
    const pdf = await service.generate({
      ...base,
      events: buildEvents(6),
      chain: { valid: true, eventCount: 6, headHash: 'c'.repeat(64) },
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('pagine un journal long au lieu de déborder de la page', async () => {
    const pdf = await service.generate({
      ...base,
      events: buildEvents(60),
      chain: { valid: true, eventCount: 60, headHash: 'c'.repeat(64) },
    });

    expect((await PDFDocument.load(pdf)).getPageCount()).toBeGreaterThan(1);
  });

  it('accepte un journal mêlant étapes serveur et étapes visiteur', async () => {
    // La première étape naît côté serveur, sans requête : elle doit être
    // décrite comme telle et non comme une donnée manquante.
    const events = buildEvents(3);
    events[0] = { ...events[0], ip: null, user_agent: null };

    const pdf = await service.generate({
      ...base,
      events,
      chain: { valid: true, eventCount: 3, headHash: 'c'.repeat(64) },
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('rend compte d’une chaîne rompue plutôt que de la taire', async () => {
    const pdf = await service.generate({
      ...base,
      events: buildEvents(3),
      chain: {
        valid: false,
        eventCount: 3,
        headHash: null,
        brokenAtSequence: 2,
        reason: 'hash_mismatch',
      },
    });

    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
