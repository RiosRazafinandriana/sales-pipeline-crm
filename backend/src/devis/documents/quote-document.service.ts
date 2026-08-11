import { BadRequestException, Injectable } from '@nestjs/common';
import { PDFDocument, PDFPage, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import type { QuoteLineItemDto } from '../shared/dto/quote-line-item.dto';
import type { QuoteTemplateView } from '../templates/quote-template.service';
import {
  CONTENT_FLOOR,
  CONTENT_WIDTH,
  FOOTER_RULE_Y,
  LINE_HEADER_HEIGHT,
  MARGIN,
  MAX_INTRODUCTION_LINES,
  MAX_TERMS_LINES,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  SIGNATURE_BLOCK,
  TOTALS_BLOCK_HEIGHT,
} from './document-layout';

export interface QuoteDocumentInput {
  quoteNumber: string;
  createdAt: Date;
  validUntil: Date;
  customer: {
    name: string;
    email: string;
    phone: string;
  };
  subject: string;
  introduction: string;
  terms: string;
  lineItems: QuoteLineItemDto[];
  taxRate: number;
  subtotalHt: number;
  taxAmount: number;
  totalTtc: number;
  template: QuoteTemplateView;
  assets?: { logo?: Buffer; cover?: Buffer; logoType?: 'png' | 'jpg'; coverType?: 'png' | 'jpg' };
}

type FontSet = {
  regular: PDFFont;
  bold: PDFFont;
};

@Injectable()
export class QuoteDocumentService {
  async generate(input: QuoteDocumentInput): Promise<Buffer> {
    const document = await PDFDocument.create();
    const fonts: FontSet = {
      regular: await document.embedFont(StandardFonts.Helvetica),
      bold: await document.embedFont(StandardFonts.HelveticaBold),
    };
    const accent = this.parseColor(input.template.accentColor);
    const logo = input.assets?.logo ? await (input.assets.logoType === 'png' ? document.embedPng(input.assets.logo) : document.embedJpg(input.assets.logo)) : undefined;
    const cover = input.assets?.cover ? await (input.assets.coverType === 'png' ? document.embedPng(input.assets.cover) : document.embedJpg(input.assets.cover)) : undefined;
    if (cover) {
      const coverPage = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      const scale = Math.max(PAGE_WIDTH / cover.width, PAGE_HEIGHT / cover.height);
      const width = cover.width * scale;
      const height = cover.height * scale;
      coverPage.drawImage(cover, {
        x: (PAGE_WIDTH - width) / 2,
        y: (PAGE_HEIGHT - height) / 2,
        width,
        height,
      });
    }

    const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let y = this.drawHeader(page, fonts, input, accent, logo);

    y = this.drawCustomerAndMetadata(page, fonts, input, y, accent);
    y = this.drawSubject(page, fonts, input, y, accent);

    // Une seule page de contenu : le devis qui déborde est refusé plutôt que
    // paginé. Le contrôle a lieu avant le tracé des lignes, pour que le message
    // porte sur ce que le commercial peut corriger.
    const rows = this.measureLineItems(input.lineItems, fonts.regular);
    this.assertFitsOnOnePage(rows, input, fonts.regular, y);

    y = this.drawLineHeader(page, fonts, y, accent);

    for (const row of rows) {
      this.drawLineItem(
        page,
        fonts,
        row.item,
        row.descriptionLines,
        y,
        row.height,
      );
      y -= row.height;
    }

    y = this.drawTotals(page, fonts, input, y, accent);
    this.drawTermsAndFooter(page, fonts, input, y, accent);
    this.drawSignatureZone(page, fonts, accent);

    document.setTitle(`Devis ${input.quoteNumber}`);
    document.setAuthor(input.template.issuerName);
    document.setSubject(input.subject);
    document.setCreator('Monetiq Flow');
    document.setCreationDate(input.createdAt);

    return Buffer.from(await document.save());
  }

  /**
   * Mesure chaque ligne avant tout tracé : la hauteur dépend du nombre de lignes
   * de description, donc de la police, et ne peut pas être devinée en amont.
   */
  private measureLineItems(
    items: QuoteLineItemDto[],
    font: PDFFont,
  ): Array<{
    item: QuoteLineItemDto;
    descriptionLines: string[];
    height: number;
  }> {
    return items.map((item) => {
      const descriptionLines = this.wrapText(item.description, font, 9, 260);
      return {
        item,
        descriptionLines,
        height: Math.max(32, descriptionLines.length * 12 + 14),
      };
    });
  }

  /**
   * Refuse un devis qui ne tient pas sur une page.
   *
   * Tronquer les lignes serait pire que refuser : le total resterait juste
   * tandis que le détail deviendrait faux, et le client signerait un document
   * qui ne dit pas ce qu'il facture.
   */
  private assertFitsOnOnePage(
    rows: ReadonlyArray<{ height: number }>,
    input: QuoteDocumentInput,
    font: PDFFont,
    contentTop: number,
  ): void {
    const available =
      contentTop -
      CONTENT_FLOOR -
      LINE_HEADER_HEIGHT -
      TOTALS_BLOCK_HEIGHT -
      this.termsHeight(input.terms, font);

    const required = rows.reduce((total, row) => total + row.height, 0);
    if (required <= available) return;

    let fitting = 0;
    let consumed = 0;
    for (const row of rows) {
      if (consumed + row.height > available) break;
      consumed += row.height;
      fitting += 1;
    }

    throw new BadRequestException(
      `Ce devis ne tient pas sur une seule page : ${rows.length} lignes ` +
        `demandées, ${fitting} au maximum avec cet objet et ces conditions. ` +
        'Regroupez des prestations, raccourcissez les descriptions, ou allégez ' +
        "l'introduction et les conditions.",
    );
  }

  private termsHeight(terms: string, font: PDFFont): number {
    if (!terms) return 0;

    const lines = Math.min(
      this.wrapText(terms, font, 8, CONTENT_WIDTH).length,
      MAX_TERMS_LINES,
    );

    return 15 + lines * 11;
  }

  /**
   * Emplacement où la signature viendra s'apposer. Dessiné dès la création :
   * sur le devis non signé il annonce ce qui est attendu, et il garantit que le
   * contenu n'a pas empiété sur la zone que le scellement va remplir.
   */
  private drawSignatureZone(
    page: PDFPage,
    fonts: FontSet,
    accent: ReturnType<typeof rgb>,
  ): void {
    page.drawRectangle({
      x: SIGNATURE_BLOCK.x,
      y: SIGNATURE_BLOCK.bottom,
      width: SIGNATURE_BLOCK.width,
      height: SIGNATURE_BLOCK.height,
      borderColor: rgb(0.82, 0.85, 0.84),
      borderWidth: 0.8,
    });

    page.drawText('SIGNATURE DU CLIENT', {
      x: SIGNATURE_BLOCK.x + 12,
      y: SIGNATURE_BLOCK.bottom + SIGNATURE_BLOCK.height - 15,
      size: 8,
      font: fonts.bold,
      color: accent,
    });
  }

  private drawHeader(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    accent: ReturnType<typeof rgb>,
    logo?: Awaited<ReturnType<PDFDocument['embedPng']>>,
  ): number {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 12,
      width: PAGE_WIDTH,
      height: 12,
      color: accent,
    });
    if (logo) {
      const scale = Math.min(82 / logo.width, 42 / logo.height);
      page.drawImage(logo, { x: MARGIN, y: PAGE_HEIGHT - 78, width: logo.width * scale, height: logo.height * scale });
    }
    page.drawText(this.clean(input.template.issuerName), {
      x: logo ? MARGIN + 96 : MARGIN,
      y: PAGE_HEIGHT - 62,
      size: 18,
      font: fonts.bold,
      color: rgb(0.08, 0.12, 0.11),
    });

    const issuerLines = [
      ...this.multiline(input.template.issuerAddress),
      input.template.issuerEmail,
      input.template.issuerPhone,
      input.template.issuerRegistration,
    ].filter(Boolean);

    issuerLines.slice(0, 5).forEach((line, index) => {
      page.drawText(this.clean(line), {
        x: MARGIN,
        y: PAGE_HEIGHT - 82 - index * 12,
        size: 8.5,
        font: fonts.regular,
        color: rgb(0.38, 0.42, 0.41),
      });
    });

    page.drawText('DEVIS', {
      x: PAGE_WIDTH - MARGIN - 105,
      y: PAGE_HEIGHT - 64,
      size: 26,
      font: fonts.bold,
      color: accent,
    });
    page.drawText(this.clean(input.quoteNumber), {
      x: PAGE_WIDTH - MARGIN - 105,
      y: PAGE_HEIGHT - 84,
      size: 10,
      font: fonts.bold,
      color: rgb(0.15, 0.19, 0.18),
    });

    return PAGE_HEIGHT - 155;
  }

  private drawCustomerAndMetadata(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    y: number,
    accent: ReturnType<typeof rgb>,
  ): number {
    page.drawRectangle({
      x: MARGIN,
      y: y - 82,
      width: CONTENT_WIDTH,
      height: 82,
      color: rgb(0.96, 0.97, 0.965),
      borderColor: rgb(0.88, 0.9, 0.89),
      borderWidth: 0.8,
    });
    page.drawText('DESTINATAIRE', {
      x: MARGIN + 14,
      y: y - 20,
      size: 8,
      font: fonts.bold,
      color: accent,
    });
    page.drawText(this.clean(input.customer.name || 'Client'), {
      x: MARGIN + 14,
      y: y - 38,
      size: 11,
      font: fonts.bold,
      color: rgb(0.1, 0.14, 0.13),
    });
    page.drawText(this.clean(input.customer.email), {
      x: MARGIN + 14,
      y: y - 54,
      size: 8.5,
      font: fonts.regular,
      color: rgb(0.35, 0.39, 0.38),
    });
    page.drawText(this.clean(input.customer.phone), {
      x: MARGIN + 14,
      y: y - 68,
      size: 8.5,
      font: fonts.regular,
      color: rgb(0.35, 0.39, 0.38),
    });

    const rightX = PAGE_WIDTH - MARGIN - 170;
    this.drawLabelValue(
      page,
      fonts,
      'Date',
      this.formatDate(input.createdAt),
      rightX,
      y - 24,
    );
    this.drawLabelValue(
      page,
      fonts,
      "Valable jusqu'au",
      this.formatDate(input.validUntil),
      rightX,
      y - 48,
    );
    this.drawLabelValue(
      page,
      fonts,
      'Devise',
      input.template.currency,
      rightX,
      y - 72,
    );

    return y - 108;
  }

  private drawSubject(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    y: number,
    accent: ReturnType<typeof rgb>,
  ): number {
    page.drawText('OBJET', {
      x: MARGIN,
      y,
      size: 8,
      font: fonts.bold,
      color: accent,
    });
    const subjectLines = this.wrapText(
      input.subject,
      fonts.bold,
      13,
      CONTENT_WIDTH,
    );
    subjectLines.forEach((line, index) => {
      page.drawText(line, {
        x: MARGIN,
        y: y - 20 - index * 16,
        size: 13,
        font: fonts.bold,
        color: rgb(0.1, 0.14, 0.13),
      });
    });
    let nextY = y - 20 - subjectLines.length * 16;

    if (input.introduction) {
      const introLines = this.wrapText(
        input.introduction,
        fonts.regular,
        9,
        CONTENT_WIDTH,
      );
      introLines.slice(0, MAX_INTRODUCTION_LINES).forEach((line, index) => {
        page.drawText(line, {
          x: MARGIN,
          y: nextY - 5 - index * 13,
          size: 9,
          font: fonts.regular,
          color: rgb(0.32, 0.36, 0.35),
        });
      });
      nextY -= Math.min(introLines.length, MAX_INTRODUCTION_LINES) * 13 + 12;
    }

    return nextY - 10;
  }

  private drawLineHeader(
    page: PDFPage,
    fonts: FontSet,
    y: number,
    accent: ReturnType<typeof rgb>,
  ): number {
    page.drawRectangle({
      x: MARGIN,
      y: y - 24,
      width: CONTENT_WIDTH,
      height: 24,
      color: accent,
    });
    this.drawTableText(
      page,
      fonts.bold,
      'Description',
      MARGIN + 9,
      y - 16,
      8.5,
      rgb(1, 1, 1),
    );
    this.drawTableText(
      page,
      fonts.bold,
      'Qté',
      MARGIN + 300,
      y - 16,
      8.5,
      rgb(1, 1, 1),
    );
    this.drawTableText(
      page,
      fonts.bold,
      'Prix HT',
      MARGIN + 350,
      y - 16,
      8.5,
      rgb(1, 1, 1),
    );
    this.drawTableText(
      page,
      fonts.bold,
      'Total HT',
      MARGIN + 430,
      y - 16,
      8.5,
      rgb(1, 1, 1),
    );
    return y - 24;
  }

  private drawLineItem(
    page: PDFPage,
    fonts: FontSet,
    item: QuoteLineItemDto,
    descriptionLines: string[],
    y: number,
    height: number,
  ): void {
    page.drawRectangle({
      x: MARGIN,
      y: y - height,
      width: CONTENT_WIDTH,
      height,
      borderColor: rgb(0.88, 0.9, 0.89),
      borderWidth: 0.5,
    });
    descriptionLines.forEach((line, index) => {
      this.drawTableText(
        page,
        fonts.regular,
        line,
        MARGIN + 9,
        y - 18 - index * 12,
        9,
        rgb(0.16, 0.2, 0.19),
      );
    });
    this.drawTableText(
      page,
      fonts.regular,
      this.formatNumber(item.quantity),
      MARGIN + 300,
      y - 19,
      9,
      rgb(0.16, 0.2, 0.19),
    );
    this.drawTableText(
      page,
      fonts.regular,
      this.formatMoney(item.unitPriceHt),
      MARGIN + 350,
      y - 19,
      9,
      rgb(0.16, 0.2, 0.19),
    );
    this.drawTableText(
      page,
      fonts.bold,
      this.formatMoney(item.quantity * item.unitPriceHt),
      MARGIN + 430,
      y - 19,
      9,
      rgb(0.1, 0.14, 0.13),
    );
  }

  private drawTotals(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    y: number,
    accent: ReturnType<typeof rgb>,
  ): number {
    const boxX = PAGE_WIDTH - MARGIN - 210;
    const boxY = y - 104;
    page.drawRectangle({
      x: boxX,
      y: boxY,
      width: 210,
      height: 92,
      color: rgb(0.96, 0.97, 0.965),
      borderColor: rgb(0.88, 0.9, 0.89),
      borderWidth: 0.8,
    });
    this.drawTotalRow(
      page,
      fonts,
      'Sous-total HT',
      input.subtotalHt,
      boxX,
      y - 31,
    );
    this.drawTotalRow(
      page,
      fonts,
      `TVA (${this.formatNumber(input.taxRate)} %)`,
      input.taxAmount,
      boxX,
      y - 54,
    );
    page.drawRectangle({
      x: boxX,
      y: boxY,
      width: 210,
      height: 31,
      color: accent,
    });
    page.drawText('TOTAL TTC', {
      x: boxX + 12,
      y: boxY + 11,
      size: 9,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
    const total = `${this.formatMoney(input.totalTtc)} ${input.template.currency}`;
    page.drawText(total, {
      x: boxX + 198 - fonts.bold.widthOfTextAtSize(total, 11),
      y: boxY + 10,
      size: 11,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
    return boxY - 22;
  }

  private drawTermsAndFooter(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    y: number,
    accent: ReturnType<typeof rgb>,
  ): void {
    if (input.terms) {
      page.drawText('CONDITIONS', {
        x: MARGIN,
        y,
        size: 8,
        font: fonts.bold,
        color: accent,
      });
      const lines = this.wrapText(input.terms, fonts.regular, 8, CONTENT_WIDTH);
      lines.slice(0, MAX_TERMS_LINES).forEach((line, index) => {
        page.drawText(line, {
          x: MARGIN,
          y: y - 15 - index * 11,
          size: 8,
          font: fonts.regular,
          color: rgb(0.38, 0.42, 0.41),
        });
      });
    }

    page.drawLine({
      start: { x: MARGIN, y: FOOTER_RULE_Y },
      end: { x: PAGE_WIDTH - MARGIN, y: FOOTER_RULE_Y },
      color: rgb(0.86, 0.88, 0.87),
      thickness: 0.6,
    });
    const footer =
      input.template.footerText ||
      `${input.template.issuerName} · ${input.template.issuerEmail}`;
    const footerLine =
      this.wrapText(footer, fonts.regular, 7.5, CONTENT_WIDTH)[0] ?? '';
    page.drawText(footerLine, {
      x: MARGIN,
      y: 31,
      size: 7.5,
      font: fonts.regular,
      color: rgb(0.45, 0.48, 0.47),
    });
    page.drawText(`Devis ${this.clean(input.quoteNumber)}`, {
      x: PAGE_WIDTH - MARGIN - 100,
      y: 31,
      size: 7.5,
      font: fonts.bold,
      color: rgb(0.45, 0.48, 0.47),
    });
  }

  private drawLabelValue(
    page: PDFPage,
    fonts: FontSet,
    label: string,
    value: string,
    x: number,
    y: number,
  ): void {
    page.drawText(this.clean(label), {
      x,
      y,
      size: 8,
      font: fonts.regular,
      color: rgb(0.42, 0.46, 0.45),
    });
    const cleanValue = this.clean(value);
    page.drawText(cleanValue, {
      x: x + 90,
      y,
      size: 8.5,
      font: fonts.bold,
      color: rgb(0.12, 0.16, 0.15),
    });
  }

  private drawTotalRow(
    page: PDFPage,
    fonts: FontSet,
    label: string,
    amount: number,
    x: number,
    y: number,
  ): void {
    page.drawText(this.clean(label), {
      x: x + 12,
      y,
      size: 8.5,
      font: fonts.regular,
      color: rgb(0.35, 0.39, 0.38),
    });
    const value = this.formatMoney(amount);
    page.drawText(value, {
      x: x + 198 - fonts.bold.widthOfTextAtSize(value, 8.5),
      y,
      size: 8.5,
      font: fonts.bold,
      color: rgb(0.12, 0.16, 0.15),
    });
  }

  private drawTableText(
    page: PDFPage,
    font: PDFFont,
    text: string,
    x: number,
    y: number,
    size: number,
    color: ReturnType<typeof rgb>,
  ): void {
    page.drawText(this.clean(text), { x, y, size, font, color });
  }

  private wrapText(
    value: string,
    font: PDFFont,
    size: number,
    maxWidth: number,
  ): string[] {
    const paragraphs = this.multiline(value);
    const lines: string[] = [];

    for (const paragraph of paragraphs) {
      const words = this.clean(paragraph).split(/\s+/).filter(Boolean);
      let current = '';

      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          current = candidate;
          continue;
        }
        if (current) lines.push(current);
        current = word;
      }

      if (current) lines.push(current);
      if (words.length === 0) lines.push('');
    }

    return lines.length > 0 ? lines : [''];
  }

  private multiline(value: string): string[] {
    return String(value ?? '').split(/\r?\n/);
  }

  private clean(value: string): string {
    return String(value ?? '')
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/…/g, '...')
      .replace(/\u00a0/g, ' ')
      .replace(/[^\x20-\x7e\xa0-\xff\u20ac]/g, ' ')
      .trim();
  }

  private formatDate(value: Date): string {
    return new Intl.DateTimeFormat('fr-FR').format(value);
  }

  private formatNumber(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      maximumFractionDigits: 2,
    })
      .format(value)
      .replace(/\u202f/g, ' ');
  }

  private formatMoney(value: number): string {
    return new Intl.NumberFormat('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
      .format(value)
      .replace(/\u202f/g, ' ');
  }

  private parseColor(hex: string): ReturnType<typeof rgb> {
    const normalized = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : '1F7A5C';
    return rgb(
      Number.parseInt(normalized.slice(0, 2), 16) / 255,
      Number.parseInt(normalized.slice(2, 4), 16) / 255,
      Number.parseInt(normalized.slice(4, 6), 16) / 255,
    );
  }
}
