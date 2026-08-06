import { Injectable } from '@nestjs/common';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { toWinAnsi, wrapText } from './pdf-text.util';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const INK = rgb(0.05, 0.1, 0.08);
const MUTED = rgb(0.42, 0.47, 0.44);
const ACCENT = rgb(0.11, 0.55, 0.45);

export interface SignedDocumentInput {
  sourceDocument: Buffer;
  quoteNumber: string;
  signatureId: string;
  signerFullName: string;
  signerRole: string;
  signerEmail: string;
  handwrittenMention: string;
  consentText: string;
  signatureImage: Buffer;
  signedAt: Date;
  ip: string | null;
  sourceDocumentSha256: string;
  verificationUrl: string;
}

/**
 * Appose une page d'attestation à la fin du devis d'origine.
 *
 * Le document source n'est jamais modifié : ses pages sont recopiées telles
 * quelles, et l'attestation est ajoutée après. C'est ce qui permet d'affirmer
 * que l'empreinte du document présenté au signataire correspond bien à celle
 * consignée dans la preuve.
 */
@Injectable()
export class SignedDocumentService {
  async generate(input: SignedDocumentInput): Promise<Buffer> {
    const document = await PDFDocument.create();
    const source = await PDFDocument.load(input.sourceDocument);
    const pages = await document.copyPages(source, source.getPageIndices());
    for (const page of pages) {
      document.addPage(page);
    }

    const fonts = {
      regular: await document.embedFont(StandardFonts.Helvetica),
      bold: await document.embedFont(StandardFonts.HelveticaBold),
    };

    await this.drawCertificatePage(document, fonts, input);

    return Buffer.from(await document.save());
  }

  private async drawCertificatePage(
    document: PDFDocument,
    fonts: { regular: PDFFont; bold: PDFFont },
    input: SignedDocumentInput,
  ): Promise<void> {
    const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let cursor = PAGE_HEIGHT - MARGIN;

    const write = (
      text: string,
      options: { font?: PDFFont; size?: number; color?: typeof INK } = {},
    ) => {
      const font = options.font ?? fonts.regular;
      const size = options.size ?? 9.5;

      for (const line of wrapText(text, font, size, CONTENT_WIDTH)) {
        cursor -= size + 3.5;
        page.drawText(line, {
          x: MARGIN,
          y: cursor,
          font,
          size,
          color: options.color ?? INK,
        });
      }
    };

    const section = (title: string) => {
      cursor -= 14;
      write(title, { font: fonts.bold, size: 8, color: ACCENT });
      cursor -= 2;
    };

    write('Attestation de signature électronique', {
      font: fonts.bold,
      size: 17,
    });
    write(`Devis ${input.quoteNumber}`, { size: 10.5, color: MUTED });

    cursor -= 8;
    page.drawLine({
      start: { x: MARGIN, y: cursor },
      end: { x: PAGE_WIDTH - MARGIN, y: cursor },
      thickness: 0.8,
      color: ACCENT,
    });

    section('SIGNATAIRE');
    write(`${input.signerFullName} · ${input.signerRole}`, {
      font: fonts.bold,
      size: 10.5,
    });
    write(input.signerEmail, { color: MUTED });

    section('MENTION RECOPIÉE PAR LE SIGNATAIRE');
    write(input.handwrittenMention, { size: 10 });

    section('SIGNATURE MANUSCRITE');
    await this.drawSignatureImage(document, page, input.signatureImage, () => {
      const top = cursor - 6;
      cursor -= 82;
      return top;
    });

    section('CONSENTEMENT RECUEILLI');
    write(input.consentText, { size: 8.5, color: MUTED });

    section('ÉLÉMENTS DE PREUVE');
    write(`Identifiant de signature : ${input.signatureId}`, { size: 8.5 });
    write(`Horodatage (UTC) : ${input.signedAt.toISOString()}`, { size: 8.5 });
    write(
      `Horodatage (Europe/Paris) : ${new Intl.DateTimeFormat('fr-FR', {
        dateStyle: 'full',
        timeStyle: 'long',
        timeZone: 'Europe/Paris',
      }).format(input.signedAt)}`,
      { size: 8.5 },
    );
    write(`Adresse IP du signataire : ${input.ip ?? 'non disponible'}`, {
      size: 8.5,
    });
    // L'empreinte publiée est celle du document soumis au signataire, la seule
    // qui puisse figurer ici : un document ne peut pas contenir son propre
    // haché. Celle du document signé figure dans le dossier de preuve.
    write('Empreinte SHA-256 du devis présenté au signataire :', { size: 8.5 });
    write(input.sourceDocumentSha256, { font: fonts.bold, size: 8 });
    // Ce document est classé par un client ordinaire : une suite de soixante-
    // quatre caractères sans explication intrigue plus qu'elle ne rassure.
    write(
      "Cette empreinte identifie le document de façon unique. Elle permet de vérifier, à tout moment, qu'il n'a pas été modifié depuis la signature.",
      { size: 7.5, color: MUTED },
    );

    section('VÉRIFICATION');
    write(
      "L'intégrité de ce document et de son journal d'audit peut être vérifiée à l'adresse suivante :",
      { size: 8.5, color: MUTED },
    );
    write(input.verificationUrl, { font: fonts.bold, size: 8.5 });

    cursor -= 16;
    write(
      toWinAnsi(
        "Signature électronique simple au sens du règlement eIDAS (UE) n° 910/2014. Établie conformément aux articles 1366 et 1367 du Code civil : identification du signataire, intégrité du document et journal d'audit horodaté.",
      ),
      { size: 7.5, color: MUTED },
    );
  }

  private async drawSignatureImage(
    document: PDFDocument,
    page: ReturnType<PDFDocument['addPage']>,
    image: Buffer,
    reserveSpace: () => number,
  ): Promise<void> {
    const embedded = await document.embedPng(image);
    const maxWidth = 220;
    const maxHeight = 70;
    const scale = Math.min(
      maxWidth / embedded.width,
      maxHeight / embedded.height,
      1,
    );
    const top = reserveSpace();

    page.drawImage(embedded, {
      x: MARGIN,
      y: top - embedded.height * scale,
      width: embedded.width * scale,
      height: embedded.height * scale,
    });
  }
}
