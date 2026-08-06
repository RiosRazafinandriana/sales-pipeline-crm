import { Injectable } from '@nestjs/common';
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import type { SignatureEventRecord } from './signature-audit.repository';
import type { ChainVerdict } from './signature-audit.service';
import { wrapText } from './pdf-text.util';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM_LIMIT = MARGIN + 24;

const INK = rgb(0.05, 0.1, 0.08);
const MUTED = rgb(0.42, 0.47, 0.44);
const ACCENT = rgb(0.11, 0.55, 0.45);
const ALERT = rgb(0.72, 0.22, 0.22);

/** Libellés lisibles : le dossier est destiné à être lu par un tiers, pas par un développeur. */
const EVENT_LABELS: Record<string, string> = {
  link_generated: 'Lien de consultation généré',
  email_sent: 'Devis envoyé par courriel',
  document_viewed: 'Devis consulté',
  document_downloaded: 'Devis téléchargé',
  identity_declared: 'Identité déclarée par le signataire',
  otp_requested: 'Code de validation envoyé',
  otp_failed: 'Code de validation refusé',
  otp_validated: 'Code de validation accepté',
  consent_given: 'Consentement recueilli',
  signature_applied: 'Signature apposée',
  evidence_sealed: 'Dossier de preuve scellé',
  timestamped: 'Horodatage qualifié obtenu',
  timestamp_skipped: 'Horodatage qualifié non configuré',
  refused: 'Devis refusé',
  legacy_acceptance: 'Acceptation antérieure au dispositif de signature',
};

export interface EvidenceDocumentInput {
  quoteNumber: string;
  signatureId: string;
  signerFullName: string;
  signerRole: string;
  signerEmail: string;
  handwrittenMention: string;
  consentText: string;
  signedAt: Date;
  sourceDocumentSha256: string;
  signedDocumentSha256: string;
  events: readonly SignatureEventRecord[];
  chain: ChainVerdict;
  verificationUrl: string;
  timestampAuthority: string | null;
  timestampGeneratedAt: Date | null;
}

@Injectable()
export class EvidenceDocumentService {
  async generate(input: EvidenceDocumentInput): Promise<Buffer> {
    const document = await PDFDocument.create();
    const fonts = {
      regular: await document.embedFont(StandardFonts.Helvetica),
      bold: await document.embedFont(StandardFonts.HelveticaBold),
      mono: await document.embedFont(StandardFonts.Courier),
    };

    const writer = new PageWriter(document, fonts);

    writer.title('Dossier de preuve');
    writer.subtitle(`Signature électronique du devis ${input.quoteNumber}`);
    writer.rule();

    writer.section('SIGNATAIRE');
    writer.line(`${input.signerFullName} · ${input.signerRole}`, {
      font: fonts.bold,
      size: 10,
    });
    writer.line(input.signerEmail, { color: MUTED });
    writer.line(
      `Signé le ${new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'full',
        timeStyle: 'long',
        timeZone: 'Europe/Paris',
      }).format(input.signedAt)}`,
    );
    writer.line(`Horodatage UTC : ${input.signedAt.toISOString()}`, {
      color: MUTED,
      size: 8.5,
    });

    writer.section('MENTION RECOPIÉE');
    writer.line(input.handwrittenMention, { size: 9.5 });

    writer.section('TEXTE DU CONSENTEMENT');
    writer.line(input.consentText, { size: 8.5, color: MUTED });

    writer.section('EMPREINTES DES DOCUMENTS');
    writer.line('Devis présenté au signataire (SHA-256)', { size: 8.5 });
    writer.line(input.sourceDocumentSha256, { font: fonts.mono, size: 8 });
    writer.line('Devis signé (SHA-256)', { size: 8.5 });
    writer.line(input.signedDocumentSha256, { font: fonts.mono, size: 8 });

    writer.section("JOURNAL D'AUDIT");
    writer.line(
      "Chaque étape est chaînée à la précédente par une empreinte cryptographique : la modification d'une seule ligne invalide toutes les suivantes.",
      { size: 8, color: MUTED },
    );
    writer.gap(4);

    for (const event of input.events) {
      writer.event(event, EVENT_LABELS[event.type] ?? event.type);
    }

    writer.section('INTÉGRITÉ DE LA CHAÎNE');
    if (input.chain.valid) {
      writer.line(
        `Chaîne vérifiée : ${input.chain.eventCount} étapes cohérentes.`,
        { font: fonts.bold, color: ACCENT },
      );
      writer.line(`Empreinte de tête : ${input.chain.headHash}`, {
        font: fonts.mono,
        size: 8,
      });
    } else {
      writer.line(
        `Chaîne invalide à l'étape ${input.chain.brokenAtSequence} (${input.chain.reason}).`,
        { font: fonts.bold, color: ALERT },
      );
    }

    writer.section('HORODATAGE QUALIFIÉ');
    if (input.timestampAuthority && input.timestampGeneratedAt) {
      writer.line(`Autorité : ${input.timestampAuthority}`);
      writer.line(`Jeton émis le ${input.timestampGeneratedAt.toISOString()}`);
    } else {
      writer.line(
        "Aucun horodatage par autorité tierce n'est associé à ce dossier.",
        { color: MUTED },
      );
    }

    writer.section('VÉRIFICATION EN LIGNE');
    writer.line(input.verificationUrl, { font: fonts.bold, size: 9 });

    writer.gap(14);
    writer.line(
      "Signature électronique simple au sens du règlement eIDAS (UE) n° 910/2014, établie conformément aux articles 1366 et 1367 du Code civil. Ce dossier réunit les éléments d'identification du signataire, la preuve de l'intégrité du document et la chronologie horodatée du parcours de signature.",
      { size: 7.5, color: MUTED },
    );

    return Buffer.from(await document.save());
  }
}

/**
 * Décrit l'origine d'une étape du journal.
 *
 * Certaines étapes naissent côté serveur, sans requête d'un visiteur : ouverture
 * du dossier de signature, scellement, horodatage. Les afficher en « IP non
 * disponible » laisserait croire à une donnée manquante dans un document
 * destiné à être opposé, alors qu'il n'y a simplement rien à consigner.
 */
function describeOrigin(record: SignatureEventRecord): string {
  if (!record.ip) {
    return 'généré par le système, sans visiteur';
  }

  return `IP ${record.ip} · ${record.user_agent ?? 'navigateur non transmis'}`;
}

type Fonts = { regular: PDFFont; bold: PDFFont; mono: PDFFont };

type WriteOptions = {
  font?: PDFFont;
  size?: number;
  color?: typeof INK;
  indent?: number;
};

/**
 * Le journal peut compter des dizaines d'étapes : la pagination est gérée au
 * fil de l'écriture plutôt qu'en calculant les hauteurs à l'avance.
 */
class PageWriter {
  private page: PDFPage;
  private cursor: number;

  constructor(
    private readonly document: PDFDocument,
    private readonly fonts: Fonts,
  ) {
    this.page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.cursor = PAGE_HEIGHT - MARGIN;
  }

  line(text: string, options: WriteOptions = {}): void {
    const font = options.font ?? this.fonts.regular;
    const size = options.size ?? 9.5;
    const indent = options.indent ?? 0;

    for (const row of wrapText(text, font, size, CONTENT_WIDTH - indent)) {
      this.advance(size + 3.5);
      this.page.drawText(row, {
        x: MARGIN + indent,
        y: this.cursor,
        font,
        size,
        color: options.color ?? INK,
      });
    }
  }

  title(text: string): void {
    this.line(text, { font: this.fonts.bold, size: 18 });
  }

  subtitle(text: string): void {
    this.line(text, { size: 10.5, color: MUTED });
  }

  section(label: string): void {
    this.gap(13);
    this.line(label, { font: this.fonts.bold, size: 8, color: ACCENT });
    this.gap(2);
  }

  rule(): void {
    this.advance(9);
    this.page.drawLine({
      start: { x: MARGIN, y: this.cursor },
      end: { x: PAGE_WIDTH - MARGIN, y: this.cursor },
      thickness: 0.8,
      color: ACCENT,
    });
  }

  gap(height: number): void {
    this.advance(height);
  }

  event(record: SignatureEventRecord, label: string): void {
    const stamp = new Intl.DateTimeFormat('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'medium',
      timeZone: 'Europe/Paris',
    }).format(new Date(record.occurred_at));

    this.gap(5);
    this.line(`${record.sequence}. ${label}`, {
      font: this.fonts.bold,
      size: 9,
    });
    this.line(`${stamp} · ${describeOrigin(record)}`, {
      size: 7.5,
      color: MUTED,
      indent: 12,
    });
    this.line(record.hash, {
      font: this.fonts.mono,
      size: 7,
      color: MUTED,
      indent: 12,
    });
  }

  private advance(height: number): void {
    if (this.cursor - height < BOTTOM_LIMIT) {
      this.page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      this.cursor = PAGE_HEIGHT - MARGIN;
    }

    this.cursor -= height;
  }
}
