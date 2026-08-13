import { Injectable } from '@nestjs/common';
import { PDFDocument, PDFPage, PDFFont, StandardFonts, rgb } from 'pdf-lib';
import type { QuoteLineItemDto } from '../shared/dto/quote-line-item.dto';
import type { QuoteTemplateView } from '../templates/quote-template.service';
import type { QuoteDesignElementDto } from '../templates/dto/quote-design.dto';
import {
  CONTENT_FLOOR,
  CONTENT_WIDTH,
  FOOTER_RULE_Y,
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
  assets?: {
    logo?: Buffer;
    cover?: Buffer;
    logoType?: 'png' | 'jpg';
    coverType?: 'png' | 'jpg';
  };
}

type FontSet = {
  regular: PDFFont;
  bold: PDFFont;
};

@Injectable()
export class QuoteDocumentService {
  async generate(input: QuoteDocumentInput): Promise<Buffer> {
    if (input.template.design?.pages.length) {
      return this.generateDesignedDocument(input);
    }

    const document = await PDFDocument.create();
    const fonts: FontSet = {
      regular: await document.embedFont(StandardFonts.Helvetica),
      bold: await document.embedFont(StandardFonts.HelveticaBold),
    };
    const accent = this.parseColor(input.template.accentColor);
    const logo = input.assets?.logo
      ? await (input.assets.logoType === 'png'
          ? document.embedPng(input.assets.logo)
          : document.embedJpg(input.assets.logo))
      : undefined;
    const cover = input.assets?.cover
      ? await (input.assets.coverType === 'png'
          ? document.embedPng(input.assets.cover)
          : document.embedJpg(input.assets.cover))
      : undefined;
    if (cover) {
      const coverPage = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      const scale = Math.max(
        PAGE_WIDTH / cover.width,
        PAGE_HEIGHT / cover.height,
      );
      const width = cover.width * scale;
      const height = cover.height * scale;
      coverPage.drawImage(cover, {
        x: (PAGE_WIDTH - width) / 2,
        y: (PAGE_HEIGHT - height) / 2,
        width,
        height,
      });
    }

    let page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let y = this.drawHeader(page, fonts, input, accent, logo);

    y = this.drawCustomerAndMetadata(page, fonts, input, y, accent);
    y = this.drawSubject(page, fonts, input, y, accent);
    y = this.drawLineHeader(page, fonts, y, accent);

    // Le tableau des prestations pagine autant que nécessaire : un devis long
    // s'étale sur plusieurs pages plutôt que d'être tronqué ou refusé.
    for (const row of this.measureLineItems(input.lineItems, fonts.regular)) {
      if (y - row.height < FOOTER_RULE_Y + 24) {
        page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = this.drawContinuationHeader(page, fonts, input, accent);
        y = this.drawLineHeader(page, fonts, y, accent);
      }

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

    // Totaux, conditions et signature vont ensemble sur la dernière page : les
    // séparer laisserait le client signer une page qui ne porte pas le montant.
    const closing =
      TOTALS_BLOCK_HEIGHT +
      this.termsHeight(input.terms, fonts.regular) +
      CONTENT_FLOOR;

    if (y - closing < 0) {
      page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = this.drawContinuationHeader(page, fonts, input, accent);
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

  private async generateDesignedDocument(
    input: QuoteDocumentInput,
  ): Promise<Buffer> {
    const document = await PDFDocument.create();
    const fonts: FontSet = {
      regular: await document.embedFont(StandardFonts.Helvetica),
      bold: await document.embedFont(StandardFonts.HelveticaBold),
    };
    const imageCache = new Map<
      string,
      Awaited<ReturnType<PDFDocument['embedPng']>>
    >();
    const renderState = { lineItemOffset: 0 };

    for (const designPage of input.template.design?.pages ?? []) {
      const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      for (const element of this.orderDesignedElements(designPage.elements)) {
        await this.drawDesignedElement(
          document,
          page,
          fonts,
          input,
          element,
          imageCache,
          renderState,
        );
      }
    }

    document.setTitle(`Devis ${input.quoteNumber}`);
    document.setAuthor(input.template.issuerName);
    document.setSubject(input.subject);
    document.setCreator('Monetiq Flow');
    document.setCreationDate(input.createdAt);

    return Buffer.from(await document.save());
  }

  private orderDesignedElements(
    elements: QuoteDesignElementDto[],
  ): QuoteDesignElementDto[] {
    const depth = (element: QuoteDesignElementDto) => {
      let current = element;
      let value = 0;
      const visited = new Set<string>();
      while (current.parentId && !visited.has(current.parentId)) {
        visited.add(current.parentId);
        const parent = elements.find((item) => item.id === current.parentId);
        if (!parent) break;
        current = parent;
        value += 1;
      }
      return value;
    };
    return [...elements].sort((left, right) => {
      const depthDifference = depth(left) - depth(right);
      if (depthDifference !== 0) return depthDifference;
      if (left.kind === 'container' && right.kind !== 'container') return -1;
      if (right.kind === 'container' && left.kind !== 'container') return 1;
      return elements.indexOf(left) - elements.indexOf(right);
    });
  }

  private async drawDesignedElement(
    document: PDFDocument,
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    element: QuoteDesignElementDto,
    imageCache: Map<string, Awaited<ReturnType<PDFDocument['embedPng']>>>,
    renderState: { lineItemOffset: number },
  ): Promise<void> {
    const scale = PAGE_WIDTH / 794;
    const x = element.x * scale;
    const width = element.width * scale;
    const height = element.height * scale;
    const y = PAGE_HEIGHT - (element.y + element.height) * scale;
    const style = element.style ?? {};
    const color = this.parseColor(style.color ?? '#1A2420');
    const background = style.backgroundColor
      ? this.parseColor(style.backgroundColor)
      : undefined;
    const borderColor = this.parseColor(style.borderColor ?? '#DCE3DF');
    const opacity = style.opacity ?? 1;

    if (element.kind === 'box' || element.kind === 'container') {
      page.drawRectangle({
        x,
        y,
        width,
        height,
        color: background,
        borderColor,
        borderWidth: (style.borderWidth ?? 0) * scale,
        opacity,
        borderOpacity: opacity,
      });
      return;
    }

    if (element.kind === 'divider' || element.kind === 'line') {
      const isDescending = style.lineDirection === 'descending';
      const startY =
        element.kind === 'divider'
          ? y + height / 2
          : isDescending
            ? y + height
            : y;
      const endY =
        element.kind === 'divider'
          ? y + height / 2
          : isDescending
            ? y
            : y + height;
      page.drawLine({
        start: { x, y: startY },
        end: { x: x + width, y: endY },
        color: borderColor,
        thickness: Math.max(0.5, (style.borderWidth ?? 1) * scale),
        opacity,
      });
      return;
    }

    if (element.kind === 'image' && element.src?.startsWith('data:image/')) {
      try {
        let image = imageCache.get(element.src);
        if (!image) {
          const separator = element.src.indexOf(',');
          const bytes = Buffer.from(element.src.slice(separator + 1), 'base64');
          image = element.src.startsWith('data:image/png')
            ? await document.embedPng(bytes)
            : await document.embedJpg(bytes);
          imageCache.set(element.src, image);
        }
        page.drawImage(image, { x, y, width, height, opacity });
      } catch {
        // Une image corrompue ne doit pas empêcher la génération du devis.
      }
      return;
    }

    if (element.kind === 'lineItems') {
      renderState.lineItemOffset += this.drawDesignedLineItems(
        page,
        fonts,
        input,
        x,
        y,
        width,
        height,
        style,
        renderState.lineItemOffset,
      );
      return;
    }

    if (element.kind === 'totals') {
      this.drawDesignedTotals(page, fonts, input, x, y, width, height, style);
      return;
    }

    if (element.kind === 'signature') {
      page.drawRectangle({
        x,
        y,
        width,
        height,
        borderColor,
        borderWidth: 0.8,
        opacity,
      });
      page.drawText('BON POUR ACCORD', {
        x: x + 10,
        y: y + height - 18,
        size: 8,
        font: fonts.bold,
        color,
      });
      page.drawText('Date, nom et signature', {
        x: x + 10,
        y: y + 10,
        size: 7,
        font: fonts.regular,
        color,
      });
      return;
    }

    const rawText = this.resolveDesignText(element.content ?? '', input);
    const font =
      style.fontWeight === 'bold' || element.kind === 'heading'
        ? fonts.bold
        : fonts.regular;
    const defaultSize =
      element.kind === 'heading'
        ? Math.max(12, 34 - (element.level ?? 1) * 4)
        : 12;
    const fontSize = (style.fontSize ?? defaultSize) * scale;
    const lines = this.wrapText(rawText, font, fontSize, Math.max(1, width));
    lines
      .slice(0, Math.max(1, Math.floor(height / (fontSize * 1.25))))
      .forEach((line, index) => {
        const lineWidth = font.widthOfTextAtSize(line, fontSize);
        const textX =
          style.textAlign === 'center'
            ? x + (width - lineWidth) / 2
            : style.textAlign === 'right'
              ? x + width - lineWidth
              : x;
        page.drawText(line, {
          x: Math.max(x, textX),
          y: y + height - fontSize - index * fontSize * 1.25,
          size: fontSize,
          font,
          color,
          opacity,
        });
      });
  }

  private drawDesignedLineItems(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    x: number,
    y: number,
    width: number,
    height: number,
    style: QuoteDesignElementDto['style'],
    offset: number,
  ): number {
    const color = this.parseColor(style?.color ?? '#1A2420');
    const accent = this.parseColor(
      style?.backgroundColor ?? input.template.accentColor,
    );
    const rowHeight = 18;
    page.drawRectangle({
      x,
      y: y + height - rowHeight,
      width,
      height: rowHeight,
      color: accent,
    });
    page.drawText('DESCRIPTION', {
      x: x + 7,
      y: y + height - 12,
      size: 7,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
    page.drawText('QTÉ', {
      x: x + width * 0.64,
      y: y + height - 12,
      size: 7,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
    page.drawText('TOTAL HT', {
      x: x + width * 0.8,
      y: y + height - 12,
      size: 7,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
    const visibleItems = input.lineItems.slice(
      offset,
      offset + Math.max(1, Math.floor((height - rowHeight) / rowHeight)),
    );
    visibleItems.forEach((item, index) => {
      const rowY = y + height - rowHeight * (index + 2);
      page.drawLine({
        start: { x, y: rowY },
        end: { x: x + width, y: rowY },
        color: rgb(0.88, 0.9, 0.89),
        thickness: 0.5,
      });
      page.drawText(this.clean(item.description).slice(0, 70), {
        x: x + 7,
        y: rowY + 6,
        size: 7.5,
        font: fonts.regular,
        color,
      });
      page.drawText(this.formatNumber(item.quantity), {
        x: x + width * 0.65,
        y: rowY + 6,
        size: 7.5,
        font: fonts.regular,
        color,
      });
      page.drawText(this.formatMoney(item.quantity * item.unitPriceHt), {
        x: x + width * 0.8,
        y: rowY + 6,
        size: 7.5,
        font: fonts.bold,
        color,
      });
    });
    return visibleItems.length;
  }

  private drawDesignedTotals(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    x: number,
    y: number,
    width: number,
    height: number,
    style: QuoteDesignElementDto['style'],
  ) {
    const color = this.parseColor(style?.color ?? '#1A2420');
    const accent = this.parseColor(
      style?.backgroundColor ?? input.template.accentColor,
    );
    page.drawRectangle({
      x,
      y,
      width,
      height,
      color: rgb(0.96, 0.97, 0.965),
      borderColor: rgb(0.86, 0.89, 0.87),
      borderWidth: 0.6,
    });
    const rows = [
      ['Sous-total HT', this.formatMoney(input.subtotalHt)],
      [
        `TVA (${this.formatNumber(input.taxRate)} %)`,
        this.formatMoney(input.taxAmount),
      ],
    ];
    rows.forEach(([label, value], index) => {
      const rowY = y + height - 17 - index * 18;
      page.drawText(label, {
        x: x + 8,
        y: rowY,
        size: 7.5,
        font: fonts.regular,
        color,
      });
      page.drawText(value, {
        x: x + width - 8 - fonts.bold.widthOfTextAtSize(value, 7.5),
        y: rowY,
        size: 7.5,
        font: fonts.bold,
        color,
      });
    });
    page.drawRectangle({ x, y, width, height: 24, color: accent });
    const total = `${this.formatMoney(input.totalTtc)} ${input.template.currency}`;
    page.drawText('TOTAL TTC', {
      x: x + 8,
      y: y + 8,
      size: 8,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
    page.drawText(total, {
      x: x + width - 8 - fonts.bold.widthOfTextAtSize(total, 9),
      y: y + 8,
      size: 9,
      font: fonts.bold,
      color: rgb(1, 1, 1),
    });
  }

  private resolveDesignText(value: string, input: QuoteDocumentInput): string {
    const replacements: Record<string, string> = {
      quote_number: input.quoteNumber,
      subject: input.subject,
      introduction: input.introduction,
      terms: input.terms,
      client_name: input.customer.name,
      client_email: input.customer.email,
      client_phone: input.customer.phone,
      issuer_name: input.template.issuerName,
      issuer_address: input.template.issuerAddress,
      issuer_email: input.template.issuerEmail,
      issuer_phone: input.template.issuerPhone,
      created_at: this.formatDate(input.createdAt),
      valid_until: this.formatDate(input.validUntil),
      total_ht: `${this.formatMoney(input.subtotalHt)} ${input.template.currency}`,
      total_ttc: `${this.formatMoney(input.totalTtc)} ${input.template.currency}`,
    };
    return value.replace(
      /\{\{([a-z_]+)\}\}/g,
      (_, key: string) => replacements[key] ?? `{{${key}}}`,
    );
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
      page.drawImage(logo, {
        x: MARGIN,
        y: PAGE_HEIGHT - 78,
        width: logo.width * scale,
        height: logo.height * scale,
      });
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

  private drawContinuationHeader(
    page: PDFPage,
    fonts: FontSet,
    input: QuoteDocumentInput,
    accent: ReturnType<typeof rgb>,
  ): number {
    page.drawRectangle({
      x: 0,
      y: PAGE_HEIGHT - 8,
      width: PAGE_WIDTH,
      height: 8,
      color: accent,
    });
    page.drawText(this.clean(input.template.issuerName), {
      x: MARGIN,
      y: PAGE_HEIGHT - 43,
      size: 11,
      font: fonts.bold,
      color: rgb(0.1, 0.14, 0.13),
    });
    page.drawText(`Devis ${this.clean(input.quoteNumber)} - suite`, {
      x: PAGE_WIDTH - MARGIN - 150,
      y: PAGE_HEIGHT - 43,
      size: 9,
      font: fonts.bold,
      color: accent,
    });
    return PAGE_HEIGHT - 70;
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
