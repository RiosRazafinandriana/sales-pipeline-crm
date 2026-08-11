import { PDFDocument, StandardFonts } from 'pdf-lib';
import { createHash } from 'node:crypto';
import { EvidenceDocumentService } from './evidence-document.service';
import { SignatureAuditService } from './signature-audit.service';
import type {
  SignatureAuditRepository,
  SignatureEventRecord,
} from './signature-audit.repository';
import { buildExpectedMention } from './signature-consent';
import type {
  SignatureMailerService,
  SignatureMail,
} from './signature-mailer.service';
import { SignatureOtpService } from './signature-otp.service';
import { SignatureService } from './signature.service';
import type {
  CreateSignatureInput,
  QuoteSignatureRecord,
  SignaturePatch,
  SignatureRepository,
} from './signature.repository';
import { SignedDocumentService } from './signed-document.service';
import { TimestampService } from './timestamp.service';
import type { PublicQuoteTokenResolver } from '../public/public-quote-token.resolver';
import type {
  CommercialQuotesRepository,
  PublicQuoteRecord,
} from '../quotes/commercial-quotes.repository';
import { StatutDevis } from 'src/domain';

const TOKEN = 'a'.repeat(48);
const CONTEXT = {
  ip: '203.0.113.7',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0)',
};

async function buildSourceQuotePdf(): Promise<Buffer> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const page = document.addPage([595.28, 841.89]);
  page.drawText('Devis DEV-2026-A1B2C3D4', { x: 48, y: 780, font, size: 14 });
  return Buffer.from(await document.save());
}

/** PNG 1x1 valide : le tracé réel vient du canvas côté navigateur. */
const SIGNATURE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/**
 * Banc d'essai du tunnel complet.
 *
 * Les services métier sont réels : audit chaîné, OTP, génération des deux PDF,
 * horodatage. Seuls les accès Supabase et l'envoi de courriel sont remplacés par
 * des doubles en mémoire, qui reproduisent les garanties dont le tunnel dépend :
 * unicité du numéro de séquence, incrément atomique du compteur d'essais,
 * refus d'écraser un document déjà stocké.
 */
class Harness {
  readonly storage = new Map<string, Buffer>();
  readonly events: SignatureEventRecord[] = [];
  readonly mails: SignatureMail[] = [];
  quote: PublicQuoteRecord;
  signature: QuoteSignatureRecord | null = null;
  acceptedAt: string | null = null;

  constructor(sourcePdf: Buffer) {
    this.storage.set('lead-1/devis-1/devis.pdf', sourcePdf);
    this.quote = {
      id: 'devis-1',
      qualified_lead_id: 'lead-1',
      devis_number: 'DEV-2026-A1B2C3D4',
      amount_ht: 10416.67,
      amount_ttc: 12500,
      tax_rate: 20,
      devise: 'EUR',
      devis_status: StatutDevis.ENVOYE,
      valid_until: '2026-09-05T00:00:00.000Z',
      pdf_url: '/api/commercial/quotes/devis-1/document',
      document_path: 'lead-1/devis-1/devis.pdf',
      created_at: '2026-08-05T09:00:00.000Z',
      public_token_hash: 'hash',
      public_token_expires_at: '2026-09-05T00:00:00.000Z',
      public_viewed_at: null,
      public_accepted_at: null,
      public_rejected_at: null,
      public_rejection_reason: null,
      qualified_leads: {
        id: 'lead-1',
        project_id: 'project-1',
        lead_status: 'devis_envoyé' as const,
        full_name: 'Camille Roux',
        email: 'camille@example.test',
        phone: '+33 6 12 34 45 12',
      },
    };
  }

  get repository(): SignatureRepository {
    return {
      findByDevisId: () => Promise.resolve(this.signature),
      findById: () => Promise.resolve(this.signature),
      create: (input: CreateSignatureInput) => {
        this.signature = {
          id: 'signature-1',
          devis_id: input.devisId,
          project_id: input.projectId,
          status: input.status ?? 'pending',
          signer_full_name: null,
          signer_role: null,
          signer_email: input.signerEmail,
          signer_phone_last4: null,
          consent_text: null,
          handwritten_mention: null,
          signature_image_path: null,
          source_document_path: input.sourceDocumentPath,
          source_document_sha256: null,
          signed_document_path: null,
          signed_document_sha256: null,
          evidence_document_path: null,
          evidence_document_sha256: null,
          otp_hash: null,
          otp_expires_at: null,
          otp_attempts: 0,
          otp_sent_count: 0,
          otp_channel: null,
          signed_at: null,
          tsa_token: null,
          tsa_authority: null,
          tsa_generated_at: null,
          events_head_hash: null,
          created_at: '2026-08-05T09:00:00.000Z',
          updated_at: '2026-08-05T09:00:00.000Z',
        };
        return Promise.resolve(this.signature);
      },
      update: (_id: string, patch: SignaturePatch) => {
        this.signature = {
          ...(this.signature as QuoteSignatureRecord),
          ...patch,
        };
        return Promise.resolve(this.signature);
      },
      consumeOtpAttempt: () => {
        const current = this.signature as QuoteSignatureRecord;
        const attempts = current.otp_attempts + 1;
        this.signature = { ...current, otp_attempts: attempts };
        return Promise.resolve(attempts);
      },
      downloadDocument: (path: string) => {
        const content = this.storage.get(path);
        if (!content) throw new Error(`Document absent: ${path}`);
        return Promise.resolve(content);
      },
      downloadSignatureImage: (path: string) => {
        const content = this.storage.get(path);
        if (!content) throw new Error(`Tracé absent: ${path}`);
        return Promise.resolve(content);
      },
      uploadDocument: (path: string, content: Buffer) => {
        // Reproduit `upsert: false` : une double signature doit échouer.
        if (this.storage.has(path)) throw new Error(`Collision: ${path}`);
        this.storage.set(path, content);
        return Promise.resolve();
      },
      uploadSignatureImage: (path: string, content: Buffer) => {
        if (this.storage.has(path)) throw new Error(`Collision: ${path}`);
        this.storage.set(path, content);
        return Promise.resolve();
      },
      removeDocuments: (paths: string[]) => {
        for (const path of paths) this.storage.delete(path);
        return Promise.resolve();
      },
    } as unknown as SignatureRepository;
  }

  get auditRepository(): SignatureAuditRepository {
    return {
      insertEvent: (event: Omit<SignatureEventRecord, 'id'>) => {
        // Reproduit uq_quote_signature_events_sequence.
        if (this.events.some((e) => e.sequence === event.sequence)) {
          throw new Error('Séquence déjà utilisée');
        }
        const stored = { ...event, id: `event-${event.sequence}` };
        this.events.push(stored);
        return Promise.resolve(stored);
      },
      listEvents: () =>
        Promise.resolve(
          [...this.events].sort((a, b) => a.sequence - b.sequence),
        ),
      findLastEvent: () =>
        Promise.resolve(
          this.events.length
            ? this.events.reduce((a, b) => (a.sequence > b.sequence ? a : b))
            : null,
        ),
    } as unknown as SignatureAuditRepository;
  }

  build(): SignatureService {
    const tokenResolver = {
      requireByToken: () => Promise.resolve(this.quote),
    } as unknown as PublicQuoteTokenResolver;

    const quotesRepository = {
      markPublicAccepted: (_id: string, signedAt: string) => {
        this.acceptedAt = signedAt;
        this.quote = { ...this.quote, devis_status: StatutDevis.SIGNE };
        return Promise.resolve();
      },
      findPublicQuoteById: () => Promise.resolve(this.quote),
    } as unknown as CommercialQuotesRepository;

    const mailer = {
      send: (mail: SignatureMail) => {
        this.mails.push(mail);
        return Promise.resolve();
      },
    } as unknown as SignatureMailerService;

    return new SignatureService(
      tokenResolver,
      quotesRepository,
      this.repository,
      new SignatureAuditService(this.auditRepository),
      new SignatureOtpService(this.repository),
      mailer,
      new SignedDocumentService(),
      new EvidenceDocumentService(),
      new TimestampService(),
    );
  }

  /** Le code tel que le signataire le lit dans sa boîte. */
  lastOtpCode(): string {
    const body = this.mails.at(-1)?.text ?? '';
    return /(\d{6})/.exec(body)?.[1] ?? '';
  }
}

describe('Tunnel de signature, de bout en bout', () => {
  let sourcePdf: Buffer;

  beforeAll(async () => {
    sourcePdf = await buildSourceQuotePdf();
  });

  async function runNominalFlow(prepare?: (harness: Harness) => void) {
    const harness = new Harness(sourcePdf);
    prepare?.(harness);
    const service = harness.build();

    await service.getState(TOKEN, CONTEXT);

    await service.start(
      TOKEN,
      { fullName: 'Camille Roux', role: 'Gérante', phoneLast4: '4512' },
      CONTEXT,
    );

    await service.sendOtp(TOKEN, CONTEXT);

    const state = await service.confirm(
      TOKEN,
      {
        otp: harness.lastOtpCode(),
        handwrittenMention: buildExpectedMention({
          quoteNumber: harness.quote.devis_number,
          amountTtc: Number(harness.quote.amount_ttc),
          currency: harness.quote.devise,
        }),
        signatureImage: SIGNATURE_PNG_DATA_URL,
        consentAccepted: true,
      },
      CONTEXT,
    );

    return { harness, service, state };
  }

  it('mène le parcours complet jusqu’à la signature', async () => {
    const { state } = await runNominalFlow();

    expect(state.status).toBe('signed');
    expect(state.signedAt).not.toBeNull();
    expect(state.hasSignedDocument).toBe(true);
  });

  it('journalise chaque étape dans l’ordre, sans trou de séquence', async () => {
    const { harness } = await runNominalFlow();
    const types = harness.events.map((e) => e.type);

    expect(types).toEqual([
      'link_generated',
      'document_viewed',
      'identity_declared',
      'otp_requested',
      'otp_validated',
      'consent_given',
      'signature_applied',
      'evidence_sealed',
      'timestamp_skipped',
    ]);
    expect(harness.events.map((e) => e.sequence)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it('consigne l’IP et le user-agent à chaque étape du parcours client', async () => {
    const { harness } = await runNominalFlow();
    // `link_generated` est posé à l'ouverture du dossier, hors requête client.
    const clientEvents = harness.events.filter(
      (e) => e.type !== 'link_generated',
    );

    for (const event of clientEvents) {
      expect(event.ip).toBe(CONTEXT.ip);
      expect(event.user_agent).toBe(CONTEXT.userAgent);
    }
  });

  it('produit une chaîne d’audit vérifiable', async () => {
    const { harness, service } = await runNominalFlow();
    const signatureId = (harness.signature as QuoteSignatureRecord).id;

    const verdict = await service.verify(signatureId);

    expect(verdict.chainValid).toBe(true);
    expect(verdict.eventCount).toBe(9);
    expect(verdict.status).toBe('signed');
    expect(verdict.signerFullName).toBe('Camille Roux');
  });

  it('relit les documents archivés et confirme leur intégrité', async () => {
    const { harness, service } = await runNominalFlow();
    const signatureId = (harness.signature as QuoteSignatureRecord).id;

    await expect(service.verify(signatureId)).resolves.toMatchObject({
      sourceDocumentIntegrity: 'intact',
      signedDocumentIntegrity: 'intact',
    });
  });

  it('détecte un devis signé remplacé dans le stockage', async () => {
    const { harness, service } = await runNominalFlow();
    const signatureId = (harness.signature as QuoteSignatureRecord).id;

    // Scénario : quelqu'un substitue le PDF archivé sans toucher à la base.
    // L'empreinte enregistrée ne décrit plus le fichier, la page doit le dire.
    harness.storage.set(
      'lead-1/devis-1/signe.pdf',
      Buffer.from('un tout autre document'),
    );

    await expect(service.verify(signatureId)).resolves.toMatchObject({
      signedDocumentIntegrity: 'altered',
      chainValid: true,
    });
  });

  it('signale un document archivé devenu introuvable', async () => {
    const { harness, service } = await runNominalFlow();
    const signatureId = (harness.signature as QuoteSignatureRecord).id;

    harness.storage.delete('lead-1/devis-1/signe.pdf');

    await expect(service.verify(signatureId)).resolves.toMatchObject({
      signedDocumentIntegrity: 'missing',
    });
  });

  it('détecte une réécriture du journal, comme le ferait une altération en base', async () => {
    const { harness, service } = await runNominalFlow();
    const signatureId = (harness.signature as QuoteSignatureRecord).id;

    // Scénario : quelqu'un maquille l'IP du signataire directement en base.
    const target = harness.events.findIndex((e) => e.type === 'consent_given');
    harness.events[target] = {
      ...harness.events[target],
      ip: '198.51.100.1',
    };

    await expect(service.verify(signatureId)).resolves.toMatchObject({
      chainValid: false,
    });
  });

  it('archive le devis signé et le dossier de preuve, et les envoie au signataire', async () => {
    const { harness } = await runNominalFlow();

    expect(harness.storage.has('lead-1/devis-1/signe.pdf')).toBe(true);
    expect(harness.storage.has('lead-1/devis-1/preuve.pdf')).toBe(true);
    expect(harness.storage.has('lead-1/devis-1/signature.png')).toBe(true);

    const notification = harness.mails.at(-1);
    expect(notification?.to).toBe('camille@example.test');
    expect(notification?.attachments).toHaveLength(2);
  });

  it('lie la preuve au document réellement présenté au signataire', async () => {
    const { harness } = await runNominalFlow();
    const signature = harness.signature as QuoteSignatureRecord;

    expect(signature.source_document_sha256).toBe(
      createHash('sha256').update(sourcePdf).digest('hex'),
    );
    expect(signature.signed_document_sha256).toBe(
      createHash('sha256')
        .update(harness.storage.get('lead-1/devis-1/signe.pdf') as Buffer)
        .digest('hex'),
    );
  });

  it('publie les deux empreintes distinctes sur la vérification publique', async () => {
    const { harness, service } = await runNominalFlow();
    const signature = harness.signature as QuoteSignatureRecord;

    const verdict = await service.verify(signature.id);

    expect(verdict.sourceDocumentSha256).toBe(
      createHash('sha256').update(sourcePdf).digest('hex'),
    );
    expect(verdict.signedDocumentSha256).toBe(
      createHash('sha256')
        .update(harness.storage.get('lead-1/devis-1/signe.pdf') as Buffer)
        .digest('hex'),
    );
    // N'en publier qu'une conduisait le lecteur à comparer son PDF à
    // l'empreinte du devis nu, puis à conclure à tort à une altération.
    expect(verdict.sourceDocumentSha256).not.toBe(verdict.signedDocumentSha256);
  });

  it('conserve le devis d’origine dans le document signé', async () => {
    const { harness } = await runNominalFlow();
    const signed = await PDFDocument.load(
      harness.storage.get('lead-1/devis-1/signe.pdf') as Buffer,
    );

    // La signature s'appose sur le devis : le nombre de pages ne bouge pas.
    expect(signed.getPageCount()).toBe(1);
  });

  it('bascule le devis en signé côté CRM', async () => {
    const { harness } = await runNominalFlow();

    expect(harness.quote.devis_status).toBe(StatutDevis.SIGNE);
    expect(harness.acceptedAt).not.toBeNull();
  });

  describe('reprise d’un scellement interrompu', () => {
    const ADMIN_ID = 'admin-1';
    const SIGNED_PATH = 'lead-1/devis-1/signe.pdf';

    /**
     * Un fichier déjà présent à l'emplacement du devis signé fait échouer le
     * dépôt, `uploadDocument` refusant d'écraser. C'est le scénario réel d'un
     * scellement interrompu : la signature est acquise, les documents non.
     */
    function runFlowWithFailedSeal() {
      return runNominalFlow((harness) => {
        harness.storage.set(SIGNED_PATH, Buffer.from('depot orphelin'));
      });
    }

    it('laisse la signature acquise mais dépourvue de documents', async () => {
      const { harness, service, state } = await runFlowWithFailedSeal();
      const signature = harness.signature as QuoteSignatureRecord;

      expect(state.status).toBe('signed');
      expect(state.hasSignedDocument).toBe(false);
      expect(signature.signed_document_path).toBeNull();
      expect(signature.source_document_sha256).not.toBeNull();

      // Le devis d'origine, lui, reste intact et vérifiable.
      await expect(service.verify(signature.id)).resolves.toMatchObject({
        sourceDocumentIntegrity: 'intact',
        signedDocumentIntegrity: 'not_sealed',
      });
    });

    it('reproduit les deux documents et les remet au signataire', async () => {
      const { harness, service } = await runFlowWithFailedSeal();
      const signature = harness.signature as QuoteSignatureRecord;

      const result = await service.reseal(signature.id, ADMIN_ID, CONTEXT);

      expect(result.signedDocumentSha256).toHaveLength(64);
      expect(result.evidenceDocumentSha256).toHaveLength(64);
      expect(harness.storage.has(SIGNED_PATH)).toBe(true);
      expect(harness.storage.has('lead-1/devis-1/preuve.pdf')).toBe(true);

      const notification = harness.mails.at(-1);
      expect(notification?.to).toBe('camille@example.test');
      expect(notification?.attachments).toHaveLength(2);
    });

    it('scelle sur l’empreinte figée à la signature, pas sur un recalcul', async () => {
      const { harness, service } = await runFlowWithFailedSeal();
      const signature = harness.signature as QuoteSignatureRecord;
      const sourceSha256 = signature.source_document_sha256;

      await service.reseal(signature.id, ADMIN_ID, CONTEXT);

      const resealed = harness.signature as QuoteSignatureRecord;
      expect(resealed.source_document_sha256).toBe(sourceSha256);
      expect(resealed.signed_document_sha256).toBe(
        createHash('sha256')
          .update(harness.storage.get(SIGNED_PATH) as Buffer)
          .digest('hex'),
      );
    });

    it('marque la reprise dans le journal d’audit', async () => {
      const { harness, service } = await runFlowWithFailedSeal();
      const signature = harness.signature as QuoteSignatureRecord;

      await service.reseal(signature.id, ADMIN_ID, CONTEXT);

      const sealed = harness.events.filter((e) => e.type === 'evidence_sealed');
      expect(sealed).toHaveLength(1);
      expect(sealed[0].payload).toMatchObject({
        regenerated: true,
        regeneratedBy: ADMIN_ID,
      });
    });

    it('laisse la chaîne d’audit vérifiable après la reprise', async () => {
      const { harness, service } = await runFlowWithFailedSeal();
      const signature = harness.signature as QuoteSignatureRecord;

      await service.reseal(signature.id, ADMIN_ID, CONTEXT);

      await expect(service.verify(signature.id)).resolves.toMatchObject({
        chainValid: true,
      });
    });

    it('refuse de régénérer les documents d’une signature déjà scellée', async () => {
      const { harness, service } = await runNominalFlow();
      const signature = harness.signature as QuoteSignatureRecord;

      await expect(
        service.reseal(signature.id, ADMIN_ID, CONTEXT),
      ).rejects.toThrow(/déjà scellée/);
    });

    it('refuse la reprise si le devis archivé a changé depuis la signature', async () => {
      const { harness, service } = await runFlowWithFailedSeal();
      const signature = harness.signature as QuoteSignatureRecord;

      // Le devis est remplacé dans le stockage : l'empreinte figée à la
      // signature ne décrit plus le fichier qu'on s'apprête à sceller.
      harness.storage.set(
        'lead-1/devis-1/devis.pdf',
        Buffer.from('un autre devis'),
      );

      await expect(
        service.reseal(signature.id, ADMIN_ID, CONTEXT),
      ).rejects.toThrow(/ne correspond plus/);
    });
  });

  describe('refus des parcours incomplets', () => {
    it('refuse une identité dont les 4 chiffres ne correspondent pas', async () => {
      const harness = new Harness(sourcePdf);
      const service = harness.build();

      await expect(
        service.start(
          TOKEN,
          { fullName: 'Camille Roux', role: 'Gérante', phoneLast4: '0000' },
          CONTEXT,
        ),
      ).rejects.toThrow(/4 derniers chiffres/i);

      // La tentative est journalisée : une série d'échecs est un signal.
      expect(harness.events.at(-1)).toMatchObject({
        type: 'identity_declared',
        payload: { accepted: false },
      });
    });

    it('refuse un code de validation erroné', async () => {
      const harness = new Harness(sourcePdf);
      const service = harness.build();

      await service.start(
        TOKEN,
        { fullName: 'Camille Roux', role: 'Gérante', phoneLast4: '4512' },
        CONTEXT,
      );
      await service.sendOtp(TOKEN, CONTEXT);

      await expect(
        service.confirm(
          TOKEN,
          {
            otp: '000000',
            handwrittenMention: buildExpectedMention({
              quoteNumber: harness.quote.devis_number,
              amountTtc: 12500,
              currency: 'EUR',
            }),
            signatureImage: SIGNATURE_PNG_DATA_URL,
            consentAccepted: true,
          },
          CONTEXT,
        ),
      ).rejects.toThrow(/code incorrect/i);

      expect(harness.quote.devis_status).toBe(StatutDevis.ENVOYE);
    });

    it('refuse une mention qui ne reprend pas le montant demandé', async () => {
      const harness = new Harness(sourcePdf);
      const service = harness.build();

      await service.start(
        TOKEN,
        { fullName: 'Camille Roux', role: 'Gérante', phoneLast4: '4512' },
        CONTEXT,
      );
      await service.sendOtp(TOKEN, CONTEXT);

      await expect(
        service.confirm(
          TOKEN,
          {
            otp: harness.lastOtpCode(),
            handwrittenMention: 'Bon pour accord.',
            signatureImage: SIGNATURE_PNG_DATA_URL,
            consentAccepted: true,
          },
          CONTEXT,
        ),
      ).rejects.toThrow(/mention recopiée/i);

      expect(harness.quote.devis_status).toBe(StatutDevis.ENVOYE);
    });

    it('refuse une signature sans consentement explicite', async () => {
      const harness = new Harness(sourcePdf);
      const service = harness.build();

      await service.start(
        TOKEN,
        { fullName: 'Camille Roux', role: 'Gérante', phoneLast4: '4512' },
        CONTEXT,
      );
      await service.sendOtp(TOKEN, CONTEXT);

      await expect(
        service.confirm(
          TOKEN,
          {
            otp: harness.lastOtpCode(),
            handwrittenMention: buildExpectedMention({
              quoteNumber: harness.quote.devis_number,
              amountTtc: 12500,
              currency: 'EUR',
            }),
            signatureImage: SIGNATURE_PNG_DATA_URL,
            consentAccepted: false,
          },
          CONTEXT,
        ),
      ).rejects.toThrow(/accepter les conditions/i);
    });

    it('refuse de signer deux fois le même devis', async () => {
      const { service } = await runNominalFlow();

      await expect(service.getState(TOKEN, CONTEXT)).resolves.toMatchObject({
        status: 'signed',
      });
      await expect(
        service.start(
          TOKEN,
          { fullName: 'Camille Roux', role: 'Gérante', phoneLast4: '4512' },
          CONTEXT,
        ),
      ).rejects.toThrow(/déjà été signé/i);
    });
  });
});
