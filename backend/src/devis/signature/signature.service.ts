import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { sha256Hex } from 'src/common/crypto/evidence-hash.util';
import { StatutDevis } from 'src/domain';
import { KanbanTransitionService } from 'src/kanban/kanban-transition.service';
import {
  PublicQuoteTokenResolver,
  resolveQuoteLead,
} from '../public/public-quote-token.resolver';
import type { PublicQuoteRecord } from '../quotes/commercial-quotes.repository';
import { CommercialQuotesRepository } from '../quotes/commercial-quotes.repository';
import type { ConfirmSignatureDto } from './dto/confirm-signature.dto';
import type { StartSignatureDto } from './dto/start-signature.dto';
import { isDurablePublicUrl } from './durable-url.util';
import { EvidenceDocumentService } from './evidence-document.service';
import { SignatureAuditService } from './signature-audit.service';
import {
  buildConsentText,
  buildExpectedMention,
  mentionMatches,
} from './signature-consent';
import { SignatureMailerService } from './signature-mailer.service';
import { SignatureOtpService, OTP_TTL_MINUTES } from './signature-otp.service';
import type { SignatureRequestContext } from './signature-event.types';
import { SignedDocumentService } from './signed-document.service';
import { TimestampService } from './timestamp.service';
import {
  SignatureRepository,
  type QuoteSignatureRecord,
} from './signature.repository';

export interface SignatureStateView {
  status: QuoteSignatureRecord['status'];
  signerFullName: string | null;
  /**
   * Adresse de remise, rappelée au signataire après la signature pour qu'il
   * sache où chercher ses documents. Déjà visible sur la page de consultation,
   * qui affiche le destinataire du devis.
   */
  signerEmail: string | null;
  expectedMention: string;
  consentText: string;
  otpSentCount: number;
  otpTtlMinutes: number;
  signedAt: string | null;
  hasSignedDocument: boolean;
}

/**
 * Verdict d'intégrité d'un des documents archivés.
 *
 * Trois états au lieu d'un booléen : un fichier introuvable n'est pas un fichier
 * altéré, et les confondre priverait le lecteur de l'information la plus utile
 * pour comprendre ce qui s'est passé.
 */
export type DocumentIntegrity = 'intact' | 'altered' | 'missing' | 'not_sealed';

interface SealParams {
  quote: PublicQuoteRecord;
  signature: QuoteSignatureRecord;
  signatureImage: Buffer;
  sourceDocument: Buffer;
  sourceSha256: string;
  signedAt: Date;
  consentText: string;
  context: SignatureRequestContext;
  /** Identifiant de l'admin, renseigné uniquement sur une reprise. */
  regeneratedBy?: string;
}

@Injectable()
export class SignatureService {
  private readonly logger = new Logger(SignatureService.name);

  constructor(
    private readonly tokenResolver: PublicQuoteTokenResolver,
    private readonly quotesRepository: CommercialQuotesRepository,
    private readonly repository: SignatureRepository,
    private readonly audit: SignatureAuditService,
    private readonly otp: SignatureOtpService,
    private readonly mailer: SignatureMailerService,
    private readonly signedDocuments: SignedDocumentService,
    private readonly evidenceDocuments: EvidenceDocumentService,
    private readonly timestamps: TimestampService,
    @Optional()
    private readonly kanbanTransitions?: KanbanTransitionService,
  ) {}

  async getState(
    token: string,
    context: SignatureRequestContext,
  ): Promise<SignatureStateView> {
    const quote = await this.tokenResolver.requireByToken(token);
    const signature = await this.requireSignature(quote);

    await this.audit.append({
      signatureId: signature.id,
      type: 'document_viewed',
      context,
    });

    return this.toView(quote, signature);
  }

  /**
   * Étape 1 : identité déclarée.
   *
   * Les 4 derniers chiffres du téléphone sont vérifiés contre la fiche du lead.
   * Ce numéro n'est jamais transmis par email : le connaître suppose une
   * relation préexistante avec le commercial, ce que la seule possession de la
   * boîte mail destinataire ne procure pas.
   */
  async start(
    token: string,
    dto: StartSignatureDto,
    context: SignatureRequestContext,
  ): Promise<SignatureStateView> {
    const quote = await this.tokenResolver.requireByToken(token);
    this.assertSignable(quote);

    const signature = await this.requireSignature(quote);
    this.assertNotSealed(signature);

    const lead = resolveQuoteLead(quote);
    const expectedLast4 = (lead?.phone ?? '').replace(/\D/g, '').slice(-4);

    if (!expectedLast4 || expectedLast4 !== dto.phoneLast4) {
      // Volontairement journalisé : une série d'échecs sur ce champ est un
      // signal, pas un incident silencieux.
      await this.audit.append({
        signatureId: signature.id,
        type: 'identity_declared',
        context,
        payload: { accepted: false },
      });

      throw new ForbiddenException(
        'Les 4 derniers chiffres ne correspondent pas au numéro que nous avons enregistré.',
      );
    }

    const updated = await this.repository.update(signature.id, {
      status: 'identified',
      signer_full_name: dto.fullName.trim(),
      signer_role: dto.role.trim(),
      signer_phone_last4: dto.phoneLast4,
    });

    await this.audit.append({
      signatureId: signature.id,
      type: 'identity_declared',
      context,
      payload: {
        accepted: true,
        fullName: updated.signer_full_name,
        role: updated.signer_role,
      },
    });

    return this.toView(quote, updated);
  }

  /** Étape 2 : émission du code de validation. */
  async sendOtp(
    token: string,
    context: SignatureRequestContext,
  ): Promise<SignatureStateView> {
    const quote = await this.tokenResolver.requireByToken(token);
    this.assertSignable(quote);

    const signature = await this.requireSignature(quote);
    this.assertNotSealed(signature);

    if (!signature.signer_full_name) {
      throw new BadRequestException(
        'Renseignez votre identité avant de demander un code.',
      );
    }

    const recipient = signature.signer_email ?? resolveQuoteLead(quote)?.email;
    if (!recipient) {
      throw new BadRequestException(
        'Aucune adresse de destination connue pour ce devis.',
      );
    }

    const code = await this.otp.issue(signature);

    await this.mailer.send({
      to: recipient,
      subject: `Code de validation pour la signature du devis ${quote.devis_number}`,
      text: [
        `Bonjour ${signature.signer_full_name},`,
        '',
        `Votre code de validation est : ${code}`,
        '',
        `Il est valable ${OTP_TTL_MINUTES} minutes et ne doit être communiqué à personne.`,
        "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.",
      ].join('\n'),
    });

    await this.audit.append({
      signatureId: signature.id,
      type: 'otp_requested',
      context,
      payload: { channel: 'email', recipient },
    });

    const refreshed = await this.repository.findById(signature.id);
    return this.toView(quote, refreshed ?? signature);
  }

  /**
   * Étape 3 : vérification du code, du consentement et de la mention, puis
   * enregistrement de la signature.
   *
   * L'ordre est strict : rien n'est écrit sur le devis tant que les trois
   * contrôles ne sont pas passés.
   */
  async confirm(
    token: string,
    dto: ConfirmSignatureDto,
    context: SignatureRequestContext,
  ): Promise<SignatureStateView> {
    const quote = await this.tokenResolver.requireByToken(token);
    this.assertSignable(quote);

    const signature = await this.requireSignature(quote);
    this.assertNotSealed(signature);

    if (!dto.consentAccepted) {
      throw new BadRequestException(
        'Vous devez accepter les conditions pour signer ce devis.',
      );
    }

    const verdict = await this.otp.verify(signature, dto.otp);
    if (!verdict.ok) {
      await this.audit.append({
        signatureId: signature.id,
        type: 'otp_failed',
        context,
        payload: { reason: verdict.reason },
      });

      throw new ForbiddenException(this.otpFailureMessage(verdict.reason));
    }

    await this.audit.append({
      signatureId: signature.id,
      type: 'otp_validated',
      context,
      payload: { channel: 'email' },
    });

    const subject = {
      quoteNumber: quote.devis_number,
      amountTtc: Number(quote.amount_ttc),
      currency: quote.devise,
    };
    const expectedMention = buildExpectedMention(subject);

    if (!mentionMatches(dto.handwrittenMention, expectedMention)) {
      throw new BadRequestException(
        'La mention recopiée ne correspond pas au texte demandé.',
      );
    }

    const consentText = buildConsentText(subject);
    const signatureImage = this.decodeSignatureImage(dto.signatureImage);
    const imagePath = `${quote.qualified_lead_id}/${quote.id}/signature.png`;

    await this.repository.uploadSignatureImage(imagePath, signatureImage);

    const signedAt = new Date().toISOString();
    const sourceDocument = await this.repository.downloadDocument(
      quote.document_path,
    );
    const sourceSha256 = sha256Hex(sourceDocument);

    const sealed = await this.repository.update(signature.id, {
      status: 'signed',
      consent_text: consentText,
      handwritten_mention: dto.handwrittenMention.trim(),
      signature_image_path: imagePath,
      source_document_path: quote.document_path,
      source_document_sha256: sourceSha256,
      signed_at: signedAt,
    });

    await this.audit.append({
      signatureId: signature.id,
      type: 'consent_given',
      context,
      payload: {
        consentText,
        handwrittenMention: dto.handwrittenMention.trim(),
        sourceDocumentSha256: sourceSha256,
      },
    });

    await this.quotesRepository.markPublicAccepted(quote.id, signedAt);
    await this.recordSignedQuoteResponse(quote);

    await this.audit.append({
      signatureId: signature.id,
      type: 'signature_applied',
      context,
      payload: { quoteNumber: quote.devis_number, signedAt },
    });

    const finalized = await this.seal({
      quote,
      signature: sealed,
      signatureImage,
      sourceDocument,
      sourceSha256,
      signedAt: new Date(signedAt),
      consentText,
      context,
    });

    return this.toView(quote, finalized);
  }

  private async recordSignedQuoteResponse(
    quote: PublicQuoteRecord,
  ): Promise<void> {
    const lead = resolveQuoteLead(quote);
    if (!lead || !this.kanbanTransitions) return;

    try {
      await this.kanbanTransitions.recordQuoteResponse({
        idLead: lead.id,
        idQuote: quote.id,
        contenu: `Le client a signé le devis ${quote.devis_number}.`,
      });
    } catch (error) {
      // La preuve de signature reste prioritaire : une indisponibilité Kanban
      // ne doit jamais invalider un document déjà signé.
      this.logger.error(
        `Devis ${quote.id} signé mais transition Kanban impossible.`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /**
   * Production des documents probatoires, après que la signature est acquise.
   *
   * Tolérante à l'échec, volontairement : le consentement est déjà recueilli et
   * journalisé, et faire échouer la requête à ce stade laisserait le signataire
   * croire que sa signature n'a pas été prise en compte alors qu'elle l'est.
   *
   * En contrepartie la signature reste au statut `signed` sans document, et cet
   * état ne se rattrape pas tout seul : `confirm()` refuse de rejouer une
   * signature déjà acquise. La reprise passe par `reseal()`, exposée sur
   * `POST /api/admin/signatures/:signatureId/reseal` et réservée à l'admin.
   * L'incident est journalisé avec le marqueur `SIGNATURE_SEAL_FAILED`, pour
   * être vu tout de suite plutôt qu'à la réclamation du client.
   */
  private async seal(params: SealParams): Promise<QuoteSignatureRecord> {
    try {
      return await this.sealDocuments(params);
    } catch (error) {
      this.logSealFailure(params, error);
      return params.signature;
    }
  }

  /**
   * Même travail, mais l'échec remonte : la reprise administrateur doit pouvoir
   * afficher ce qui a bloqué, là où le tunnel client doit rester silencieux.
   */
  private async sealDocuments(
    params: SealParams,
  ): Promise<QuoteSignatureRecord> {
    const { quote, signature, context } = params;
    const verificationUrl = this.verificationUrl(signature.id);
    const uploaded: string[] = [];

    try {
      const signedPdf = await this.signedDocuments.generate({
        sourceDocument: params.sourceDocument,
        quoteNumber: quote.devis_number,
        signatureId: signature.id,
        signerFullName: signature.signer_full_name ?? '',
        signerRole: signature.signer_role ?? '',
        signerEmail: signature.signer_email ?? '',
        handwrittenMention: signature.handwritten_mention ?? '',
        consentText: params.consentText,
        signatureImage: params.signatureImage,
        signedAt: params.signedAt,
        ip: context.ip,
        sourceDocumentSha256: params.sourceSha256,
        verificationUrl,
      });

      const signedPath = `${quote.qualified_lead_id}/${quote.id}/signe.pdf`;
      await this.repository.uploadDocument(signedPath, signedPdf);
      uploaded.push(signedPath);
      const signedSha256 = sha256Hex(signedPdf);

      await this.audit.append({
        signatureId: signature.id,
        type: 'evidence_sealed',
        context,
        // Une reprise administrateur est tracée comme telle : le journal doit
        // dire que ces documents ont été produits après coup, par un tiers, et
        // non dans la continuité du geste du signataire.
        payload: params.regeneratedBy
          ? {
              signedDocumentSha256: signedSha256,
              regenerated: true,
              regeneratedBy: params.regeneratedBy,
            }
          : { signedDocumentSha256: signedSha256 },
      });

      const chain = await this.audit.verifyChain(signature.id);
      const events = await this.audit.listEvents(signature.id);

      const evidencePdf = await this.evidenceDocuments.generate({
        quoteNumber: quote.devis_number,
        signatureId: signature.id,
        signerFullName: signature.signer_full_name ?? '',
        signerRole: signature.signer_role ?? '',
        signerEmail: signature.signer_email ?? '',
        handwrittenMention: signature.handwritten_mention ?? '',
        consentText: params.consentText,
        signedAt: params.signedAt,
        sourceDocumentSha256: params.sourceSha256,
        signedDocumentSha256: signedSha256,
        events,
        chain,
        verificationUrl,
        timestampAuthority: null,
        timestampGeneratedAt: null,
      });

      const evidencePath = `${quote.qualified_lead_id}/${quote.id}/preuve.pdf`;
      await this.repository.uploadDocument(evidencePath, evidencePdf);
      uploaded.push(evidencePath);
      const evidenceSha256 = sha256Hex(evidencePdf);

      // L'horodatage porte sur l'empreinte du dossier de preuve, qui récapitule
      // tout le reste : un seul jeton suffit donc à ancrer l'ensemble dans le
      // temps auprès d'un tiers.
      const stamp = await this.timestamps.stamp(evidenceSha256);
      await this.audit.append({
        signatureId: signature.id,
        type: stamp ? 'timestamped' : 'timestamp_skipped',
        context,
        payload: stamp
          ? { authority: stamp.authority, evidenceSha256 }
          : { evidenceSha256 },
      });

      const head = await this.audit.verifyChain(signature.id);
      const finalized = await this.repository.update(signature.id, {
        signed_document_path: signedPath,
        signed_document_sha256: signedSha256,
        evidence_document_path: evidencePath,
        evidence_document_sha256: evidenceSha256,
        tsa_token: stamp?.token ?? null,
        tsa_authority: stamp?.authority ?? null,
        tsa_generated_at: stamp?.generatedAt.toISOString() ?? null,
        events_head_hash: head.valid ? head.headHash : null,
      });

      await this.notifySigned(quote, finalized, signedPdf, evidencePdf);

      return finalized;
    } catch (error) {
      // Les fichiers déjà déposés sont retirés : les laisser ferait échouer
      // toute reprise ultérieure, `uploadDocument` refusant d'écraser.
      await this.repository.removeDocuments(uploaded);
      throw error;
    }
  }

  /**
   * Journalise un scellement manqué sous une forme repérable par une alerte.
   *
   * Le marqueur `SIGNATURE_SEAL_FAILED` est stable et volontairement unique dans
   * le code : c'est sur lui que se branche une règle de notification. Sans ce
   * signal, l'incident ne se découvrait qu'au moment où le client réclamait des
   * documents qu'il n'avait jamais reçus.
   */
  private logSealFailure(params: SealParams, error: unknown): void {
    const { quote, signature } = params;

    this.logger.error(
      `SIGNATURE_SEAL_FAILED signature=${signature.id} devis=${quote.devis_number} ` +
        `quoteId=${quote.id} signataire=${signature.signer_email ?? 'inconnu'} : ` +
        "la signature est acquise mais aucun document n'a pu être produit. " +
        `Reprise : POST /api/admin/signatures/${signature.id}/reseal`,
      error instanceof Error ? error.stack : String(error),
    );
  }

  private async notifySigned(
    quote: PublicQuoteRecord,
    signature: QuoteSignatureRecord,
    signedPdf: Buffer,
    evidencePdf: Buffer,
  ): Promise<void> {
    const recipient = signature.signer_email;
    if (!recipient) return;

    // L'envoi au signataire est lui-même un élément de preuve : il atteste que
    // les documents lui ont été remis, à une date, sur l'adresse qu'il a
    // utilisée pour signer.
    await this.mailer.send({
      to: recipient,
      subject: `Votre devis ${quote.devis_number} signé`,
      text: [
        `Bonjour ${signature.signer_full_name ?? ''},`.trim(),
        '',
        `Vous trouverez ci-joint le devis ${quote.devis_number} signé électroniquement,`,
        'accompagné de son dossier de preuve.',
        '',
        'Conservez ces deux documents : ils attestent de votre engagement.',
      ].join('\n'),
      attachments: [
        {
          filename: `devis-${quote.devis_number}-signe.pdf`,
          content: signedPdf,
          contentType: 'application/pdf',
        },
        {
          filename: `devis-${quote.devis_number}-preuve.pdf`,
          content: evidencePdf,
          contentType: 'application/pdf',
        },
      ],
    });
  }

  /**
   * L'adresse suit `FRONTEND_URL` : changer la variable change les documents
   * suivants. En revanche, un PDF déjà produit garde la sienne pour toujours,
   * un fichier ne se met pas à jour.
   *
   * D'où l'avertissement : signer un vrai devis alors que la variable pointe
   * sur un tunnel de test ou sur une machine locale produirait un dossier de
   * preuve définitivement invérifiable, sans que rien ne le signale.
   */
  private verificationUrl(signatureId: string): string {
    const base = (process.env.FRONTEND_URL ?? '').replace(/\/$/, '');

    if (!isDurablePublicUrl(base)) {
      this.logger.warn(
        `FRONTEND_URL vaut "${base}" : l'adresse de vérification gravée dans ce ` +
          'dossier de preuve ne sera pas joignable durablement. Acceptable en test, ' +
          'jamais pour un devis réel.',
      );
    }

    return `${base}/devis/verification/${signatureId}`;
  }

  async downloadSignedDocument(
    token: string,
    kind: 'signed' | 'evidence',
    context: SignatureRequestContext,
  ): Promise<{ content: Buffer; filename: string }> {
    const quote = await this.tokenResolver.requireByToken(token);
    const signature = await this.repository.findByDevisId(quote.id);

    const path =
      kind === 'signed'
        ? signature?.signed_document_path
        : signature?.evidence_document_path;

    if (!signature || !path) {
      throw new NotFoundException(
        kind === 'signed'
          ? "Ce devis n'a pas encore de version signée."
          : "Aucun dossier de preuve n'est disponible pour ce devis.",
      );
    }

    await this.audit.append({
      signatureId: signature.id,
      type: 'document_downloaded',
      context,
      payload: { kind },
    });

    return {
      content: await this.repository.downloadDocument(path),
      filename: `devis-${quote.devis_number}-${kind === 'signed' ? 'signe' : 'preuve'}.pdf`,
    };
  }

  /**
   * Reprise d'un scellement interrompu, réservée à l'admin.
   *
   * Ne rejoue rien du consentement : l'identité, la mention, le tracé et
   * l'horodatage de signature sont relus tels qu'ils ont été figés, et seuls les
   * documents sont reproduits. C'est pour cette raison qu'elle ne passe pas par
   * `confirm()`, qui refuserait à juste titre de signer deux fois.
   */
  async reseal(
    signatureId: string,
    adminUserId: string,
    context: SignatureRequestContext,
  ): Promise<{ signedDocumentSha256: string; evidenceDocumentSha256: string }> {
    const signature = await this.repository.findById(signatureId);
    if (!signature) {
      throw new NotFoundException('Signature introuvable.');
    }

    if (signature.status !== 'signed') {
      throw new ConflictException(
        "Ce processus n'a pas abouti à une signature : il n'y a rien à sceller.",
      );
    }

    // Garde-fou central : ne jamais reproduire les documents d'une signature
    // déjà scellée. Le trigger en base refuserait la réécriture, mais échouer
    // ici évite de régénérer des PDF pour rien et de brouiller le journal.
    if (signature.signed_document_path) {
      throw new ConflictException(
        'Cette signature est déjà scellée : ses documents ne se régénèrent pas.',
      );
    }

    const missing = this.missingSealInputs(signature);
    if (missing) {
      throw new ConflictException(
        `Reprise impossible : ${missing} manque sur cette signature.`,
      );
    }

    const quote = await this.quotesRepository.findPublicQuoteById(
      signature.devis_id,
    );
    if (!quote) {
      throw new NotFoundException(
        'Le devis de cette signature est introuvable.',
      );
    }

    const sourceDocument = await this.repository.downloadDocument(
      signature.source_document_path as string,
    );
    const sourceSha256 = sha256Hex(sourceDocument);

    // Le devis archivé doit être exactement celui qui a été signé. S'il a changé
    // depuis, le reproduire graverait sur l'attestation une empreinte que le
    // document ne vérifie plus : mieux vaut refuser et traiter l'incident.
    if (sourceSha256 !== signature.source_document_sha256) {
      throw new ConflictException(
        "Le devis archivé ne correspond plus à l'empreinte enregistrée lors de " +
          'la signature : la reprise est refusée.',
      );
    }

    const signatureImage = await this.repository.downloadSignatureImage(
      signature.signature_image_path as string,
    );

    // Une tentative précédente a pu déposer un fichier avant d'échouer, sans
    // parvenir à le retirer. La base ne référençant aucun document, ce qui
    // traîne à ces emplacements est un orphelin, et `uploadDocument` refuse
    // d'écraser.
    await this.repository.removeDocuments([
      `${quote.qualified_lead_id}/${quote.id}/signe.pdf`,
      `${quote.qualified_lead_id}/${quote.id}/preuve.pdf`,
    ]);

    const finalized = await this.sealDocuments({
      quote,
      signature,
      signatureImage,
      sourceDocument,
      sourceSha256,
      signedAt: new Date(signature.signed_at as string),
      consentText: signature.consent_text as string,
      context,
      regeneratedBy: adminUserId,
    });

    this.logger.log(
      `Scellement repris pour la signature ${signature.id} (devis ${quote.devis_number}) par l'admin ${adminUserId}.`,
    );

    return {
      signedDocumentSha256: finalized.signed_document_sha256 as string,
      evidenceDocumentSha256: finalized.evidence_document_sha256 as string,
    };
  }

  /**
   * Relit le fichier archivé et recalcule son empreinte.
   *
   * C'est ce qui distingue une vérification d'un simple affichage : jusqu'ici la
   * page publiait l'empreinte enregistrée en base sans jamais ouvrir le
   * document. Un fichier remplacé dans le stockage passait donc inaperçu, la
   * page continuant d'afficher l'ancienne valeur et un verdict favorable.
   *
   * L'échec de lecture ne remonte pas : un document introuvable est une réponse
   * en soi, et la transformer en erreur 500 priverait le lecteur du verdict sur
   * le reste du dossier.
   */
  private async checkDocumentIntegrity(
    path: string | null,
    expectedSha256: string | null,
  ): Promise<DocumentIntegrity> {
    if (!path || !expectedSha256) return 'not_sealed';

    try {
      const content = await this.repository.downloadDocument(path);
      return sha256Hex(content) === expectedSha256 ? 'intact' : 'altered';
    } catch {
      return 'missing';
    }
  }

  /** Nomme la première pièce manquante, pour un message d'erreur exploitable. */
  private missingSealInputs(signature: QuoteSignatureRecord): string | null {
    if (!signature.source_document_path) return 'le chemin du devis signé';
    if (!signature.source_document_sha256) return "l'empreinte du devis signé";
    if (!signature.signature_image_path) return 'le tracé de signature';
    if (!signature.consent_text) return 'le texte du consentement';
    if (!signature.signed_at) return "l'horodatage de signature";
    return null;
  }

  /**
   * Vérification publique d'intégrité, cible du QR code apposé sur le document
   * signé. Elle recalcule la chaîne à partir de la base : un événement réécrit,
   * même avec les privilèges service_role, rend le verdict négatif.
   */
  async verify(signatureId: string): Promise<{
    signatureId: string;
    status: QuoteSignatureRecord['status'];
    signedAt: string | null;
    signerFullName: string | null;
    sourceDocumentSha256: string | null;
    signedDocumentSha256: string | null;
    sourceDocumentIntegrity: DocumentIntegrity;
    signedDocumentIntegrity: DocumentIntegrity;
    chainValid: boolean;
    eventCount: number;
    timestampAuthority: string | null;
  }> {
    const signature = await this.repository.findById(signatureId);
    if (!signature) {
      throw new NotFoundException('Signature introuvable.');
    }

    const [chain, sourceDocumentIntegrity, signedDocumentIntegrity] =
      await Promise.all([
        this.audit.verifyChain(signature.id),
        this.checkDocumentIntegrity(
          signature.source_document_path,
          signature.source_document_sha256,
        ),
        this.checkDocumentIntegrity(
          signature.signed_document_path,
          signature.signed_document_sha256,
        ),
      ]);

    return {
      signatureId: signature.id,
      status: signature.status,
      signedAt: signature.signed_at,
      // Le nom du signataire est le seul élément nominatif exposé : il permet
      // de rapprocher le document de son signataire sans divulguer ses
      // coordonnées à qui détient l'identifiant.
      signerFullName: signature.signer_full_name,
      // Les deux empreintes sont exposées parce qu'elles répondent à deux
      // questions différentes, et que n'en publier qu'une prête à confusion :
      // celle imprimée sur l'attestation est celle du devis *avant* fusion,
      // seule possible sur un document qui ne peut pas contenir son propre
      // haché. Le lecteur qui compare le PDF qu'il détient à la seule empreinte
      // du document signé conclurait à tort à une altération.
      sourceDocumentSha256: signature.source_document_sha256,
      signedDocumentSha256: signature.signed_document_sha256,
      sourceDocumentIntegrity,
      signedDocumentIntegrity,
      chainValid: chain.valid,
      eventCount: chain.eventCount,
      timestampAuthority: signature.tsa_authority,
    };
  }

  /**
   * Un processus est ouvert à la demande si l'envoi du devis n'en a pas déjà
   * créé un : les devis émis avant la mise en service du tunnel n'en ont pas.
   */
  private async requireSignature(
    quote: PublicQuoteRecord,
  ): Promise<QuoteSignatureRecord> {
    const existing = await this.repository.findByDevisId(quote.id);
    if (existing) return existing;

    const lead = resolveQuoteLead(quote);
    if (!lead?.project_id) {
      throw new ConflictException(
        'Ce devis ne peut pas être signé : projet introuvable.',
      );
    }

    const created = await this.repository.create({
      devisId: quote.id,
      projectId: lead.project_id,
      signerEmail: lead.email,
      sourceDocumentPath: quote.document_path,
    });

    await this.audit.append({
      signatureId: created.id,
      type: 'link_generated',
      payload: { quoteNumber: quote.devis_number },
    });

    return created;
  }

  private assertSignable(quote: PublicQuoteRecord): void {
    if (quote.devis_status === StatutDevis.SIGNE) {
      throw new ConflictException('Ce devis a déjà été signé.');
    }
    if (quote.devis_status === StatutDevis.REFUSE) {
      throw new ForbiddenException('Ce devis a été refusé.');
    }
  }

  private assertNotSealed(signature: QuoteSignatureRecord): void {
    if (signature.status === 'signed') {
      throw new ConflictException('Ce devis a déjà été signé.');
    }
  }

  private otpFailureMessage(reason: string): string {
    switch (reason) {
      case 'expired':
        return 'Ce code a expiré. Demandez-en un nouveau.';
      case 'too_many_attempts':
        return 'Trop de tentatives. Demandez un nouveau code.';
      case 'no_code':
        return "Aucun code n'a été demandé pour cette signature.";
      default:
        return 'Code incorrect.';
    }
  }

  private decodeSignatureImage(dataUrl: string): Buffer {
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const content = Buffer.from(base64, 'base64');

    if (content.length === 0) {
      throw new BadRequestException('Tracé de signature vide.');
    }

    return content;
  }

  private toView(
    quote: PublicQuoteRecord,
    signature: QuoteSignatureRecord,
  ): SignatureStateView {
    const subject = {
      quoteNumber: quote.devis_number,
      amountTtc: Number(quote.amount_ttc),
      currency: quote.devise,
    };

    return {
      status: signature.status,
      signerFullName: signature.signer_full_name,
      signerEmail: signature.signer_email,
      expectedMention: buildExpectedMention(subject),
      consentText: buildConsentText(subject),
      otpSentCount: signature.otp_sent_count,
      otpTtlMinutes: OTP_TTL_MINUTES,
      signedAt: signature.signed_at,
      hasSignedDocument: Boolean(signature.signed_document_path),
    };
  }
}
