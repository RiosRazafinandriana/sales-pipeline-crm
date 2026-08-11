import { Injectable } from '@nestjs/common';
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib';
import {
  SIGNATURE_BLOCK,
  SIGNATURE_BLOCK_TOP,
} from '../documents/document-layout';
import { toWinAnsi, wrapText } from './pdf-text.util';

const INK = rgb(0.05, 0.1, 0.08);
const MUTED = rgb(0.42, 0.47, 0.44);
const ACCENT = rgb(0.11, 0.55, 0.45);

/** Marge intérieure de la zone réservée. */
const PADDING = 12;
const INNER_WIDTH = SIGNATURE_BLOCK.width - PADDING * 2;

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
 * Appose la signature dans la zone que le devis lui a réservée.
 *
 * Aucune page n'est ajoutée : le client exige un devis d'une seule page de
 * contenu. La signature est donc dessinée sur la dernière page du document
 * d'origine, à l'emplacement convenu dans `document-layout.ts`.
 *
 * Les pages sources sont recopiées sans être retouchées ailleurs que dans cette
 * zone : le devis que le signataire a lu reste intégralement lisible dans le
 * document signé, et son empreinte figure au dossier de preuve.
 *
 * Les éléments de preuve détaillés (empreintes, journal d'audit, adresse IP,
 * horodatage) ne tiennent pas ici et n'ont pas à y tenir : ils constituent le
 * dossier de preuve, remis au signataire en même temps que ce document. Seuls
 * restent l'identifiant de signature et l'adresse de vérification, sans
 * lesquels le porteur du PDF ne pourrait rien contrôler.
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

    // La zone réservée est en bas de la page de contenu, qui est la dernière :
    // une éventuelle couverture est en tête, et le devis ne pagine plus.
    const target = pages[pages.length - 1];
    if (!target) {
      throw new Error('Le devis source ne contient aucune page à signer.');
    }

    await this.drawSignatureBlock(document, target, fonts, input);

    return Buffer.from(await document.save());
  }

  private async drawSignatureBlock(
    document: PDFDocument,
    page: PDFPage,
    fonts: { regular: PDFFont; bold: PDFFont },
    input: SignedDocumentInput,
  ): Promise<void> {
    // Le libellé « SIGNATURE DU CLIENT » posé à la création est recouvert : la
    // zone n'est plus en attente, elle est remplie.
    page.drawRectangle({
      x: SIGNATURE_BLOCK.x + 1,
      y: SIGNATURE_BLOCK.bottom + 1,
      width: SIGNATURE_BLOCK.width - 2,
      height: SIGNATURE_BLOCK.height - 2,
      color: rgb(1, 1, 1),
    });
    page.drawRectangle({
      x: SIGNATURE_BLOCK.x,
      y: SIGNATURE_BLOCK.bottom,
      width: SIGNATURE_BLOCK.width,
      height: SIGNATURE_BLOCK.height,
      borderColor: ACCENT,
      borderWidth: 0.8,
    });

    const left = SIGNATURE_BLOCK.x + PADDING;
    let cursor = SIGNATURE_BLOCK_TOP - PADDING;

    const write = (
      text: string,
      options: { font?: PDFFont; size?: number; color?: typeof INK } = {},
    ) => {
      const font = options.font ?? fonts.regular;
      const size = options.size ?? 7.5;

      for (const line of wrapText(text, font, size, INNER_WIDTH)) {
        cursor -= size + 2;
        page.drawText(line, {
          x: left,
          y: cursor,
          font,
          size,
          color: options.color ?? INK,
        });
      }
    };

    write('MENTION RECOPIÉE PAR LE SIGNATAIRE', {
      font: fonts.bold,
      size: 6.5,
      color: ACCENT,
    });
    write(toWinAnsi(input.handwrittenMention), { size: 7.5 });

    cursor -= 4;
    write('SIGNATURE MANUSCRITE', {
      font: fonts.bold,
      size: 6.5,
      color: ACCENT,
    });

    // Le tracé et l'identité se partagent la même bande : la signature à
    // gauche, ce qu'elle engage à droite, comme sur un parapheur.
    const drawingTop = cursor - 2;
    await this.drawSignatureImage(document, page, input.signatureImage, {
      x: left,
      top: drawingTop,
    });

    const rightX = SIGNATURE_BLOCK.x + SIGNATURE_BLOCK.width / 2;
    page.drawText(
      toWinAnsi(`${input.signerFullName} · ${input.signerRole}`.trim()),
      {
        x: rightX,
        y: drawingTop - 10,
        size: 8,
        font: fonts.bold,
        color: INK,
      },
    );
    page.drawText(
      toWinAnsi(
        `Signé le ${new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Europe/Paris',
        }).format(input.signedAt)}`,
      ),
      {
        x: rightX,
        y: drawingTop - 22,
        size: 7.5,
        font: fonts.regular,
        color: MUTED,
      },
    );
    page.drawText(toWinAnsi(input.signerEmail), {
      x: rightX,
      y: drawingTop - 33,
      size: 7,
      font: fonts.regular,
      color: MUTED,
    });

    // Sans ces deux repères, le porteur du document n'a aucun moyen de retrouver
    // la vérification : ils ne sont donc pas facultatifs.
    page.drawText(toWinAnsi(`Vérification : ${input.verificationUrl}`), {
      x: left,
      y: SIGNATURE_BLOCK.bottom + 15,
      size: 6.5,
      font: fonts.bold,
      color: ACCENT,
    });
    page.drawText(
      toWinAnsi(
        `Signature électronique simple (eIDAS, art. 1367 C. civ.) · Identifiant ${input.signatureId}`,
      ),
      {
        x: left,
        y: SIGNATURE_BLOCK.bottom + 6,
        size: 6,
        font: fonts.regular,
        color: MUTED,
      },
    );
  }

  /**
   * Le tracé est borné en largeur comme en hauteur : il partage désormais sa
   * bande avec l'identité du signataire, et un tracé large déborderait dessus.
   */
  private async drawSignatureImage(
    document: PDFDocument,
    page: PDFPage,
    image: Buffer,
    position: { x: number; top: number },
  ): Promise<void> {
    const embedded = await document.embedPng(image);
    const maxWidth = SIGNATURE_BLOCK.width / 2 - PADDING * 2;
    const maxHeight = 34;
    const scale = Math.min(
      maxWidth / embedded.width,
      maxHeight / embedded.height,
      1,
    );

    page.drawImage(embedded, {
      x: position.x,
      y: position.top - embedded.height * scale,
      width: embedded.width * scale,
      height: embedded.height * scale,
    });
  }
}
