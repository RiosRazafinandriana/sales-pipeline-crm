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

/** Retrait vertical depuis le haut de la zone réservée. */
const PADDING = 10;
const INNER_WIDTH = SIGNATURE_BLOCK.width;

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
 * Aucune page n'est ajoutée. Le devis pagine librement, un tableau de
 * prestations long s'étalant sur autant de pages qu'il faut, mais la signature
 * vient toujours en dernier : elle est dessinée sur la dernière page, à
 * l'emplacement convenu dans `document-layout.ts`.
 *
 * Les pages sources sont recopiées sans être retouchées ailleurs que dans cette
 * zone : le devis que le signataire a lu reste intégralement lisible dans le
 * document signé, et son empreinte figure au dossier de preuve.
 *
 * Le bloc se limite à ce que le signataire a produit, la mention recopiée et le
 * tracé. Tout le reste (identité, consentement, empreintes, adresse IP, journal
 * d'audit, mention eIDAS) constitue le dossier de preuve, remis au signataire en
 * même temps que ce document. Seule subsiste, en pied de bloc, la ligne qui
 * porte l'identifiant et l'adresse de vérification, sans laquelle le porteur du
 * PDF n'aurait aucun moyen de contrôler quoi que ce soit.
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

    // La zone réservée est en bas de la dernière page : c'est là que le
    // générateur du devis l'a placée, après les totaux et les conditions.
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
    // La zone est recouverte en blanc, cadre compris : elle n'est plus en
    // attente, et le libellé posé à la création n'a plus lieu d'être.
    page.drawRectangle({
      x: SIGNATURE_BLOCK.x - 2,
      y: SIGNATURE_BLOCK.bottom - 2,
      width: SIGNATURE_BLOCK.width + 4,
      height: SIGNATURE_BLOCK.height + 4,
      color: rgb(1, 1, 1),
    });

    const left = SIGNATURE_BLOCK.x;
    let cursor = SIGNATURE_BLOCK_TOP - PADDING;

    const write = (
      text: string,
      options: { font?: PDFFont; size?: number; color?: typeof INK } = {},
    ) => {
      const font = options.font ?? fonts.regular;
      const size = options.size ?? 9;

      for (const line of wrapText(text, font, size, INNER_WIDTH)) {
        cursor -= size + 3;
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
      size: 7.5,
      color: ACCENT,
    });
    write(toWinAnsi(input.handwrittenMention), { size: 9 });

    cursor -= 8;
    write('SIGNATURE MANUSCRITE', {
      font: fonts.bold,
      size: 7.5,
      color: ACCENT,
    });

    await this.drawSignatureImage(document, page, input.signatureImage, {
      x: left,
      top: cursor - 4,
    });

    // Seul repère conservé hors du bloc : sans lui, le porteur du document
    // n'aurait aucun moyen d'atteindre la vérification. Tout le reste (identité,
    // consentement, empreintes, adresse IP, journal) constitue le dossier de
    // preuve, remis au signataire avec ce document.
    page.drawText(
      toWinAnsi(
        `Signature électronique · ${input.signatureId} · ${input.verificationUrl}`,
      ),
      {
        x: left,
        y: SIGNATURE_BLOCK.bottom - 1,
        size: 6,
        font: fonts.regular,
        color: MUTED,
      },
    );
  }

  /**
   * Le tracé est borné en hauteur comme en largeur : venu d'un canvas de
   * navigateur, il arrive dans des dimensions imprévisibles et déborderait de la
   * zone réservée, donc sur les conditions de vente juste au-dessus.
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
