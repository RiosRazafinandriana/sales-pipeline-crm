import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib';
import { toWinAnsi, wrapText } from './pdf-text.util';

describe('toWinAnsi', () => {
  it('remplace les apostrophes et guillemets typographiques', () => {
    expect(toWinAnsi('L’accord « test »')).toBe("L'accord « test »");
    expect(toWinAnsi('“devis”')).toBe('"devis"');
  });

  it('remplace le symbole euro, absent du jeu WinAnsi de pdf-lib', () => {
    expect(toWinAnsi('12 500,00 €')).toBe('12 500,00 EUR');
  });

  it('conserve les accents français, qui sont dans WinAnsi', () => {
    expect(toWinAnsi('Bon pour accord, lu et approuvé, à régler')).toBe(
      'Bon pour accord, lu et approuvé, à régler',
    );
  });

  it('remplace les espaces insécables par des espaces ordinaires', () => {
    expect(toWinAnsi('12 500')).toBe('12 500');
    expect(toWinAnsi('12 500')).toBe('12 500');
  });

  it('neutralise tout caractère hors jeu plutôt que d’échouer', () => {
    expect(toWinAnsi('signature 🖊 valide')).toBe('signature ?? valide');
  });
});

describe('wrapText', () => {
  let font: PDFFont;

  beforeAll(async () => {
    const document = await PDFDocument.create();
    font = await document.embedFont(StandardFonts.Helvetica);
  });

  it('découpe un texte long en lignes qui tiennent dans la largeur', () => {
    const text =
      'Bon pour accord, lu et approuvé, pour la somme de douze mille cinq cents euros toutes taxes comprises.';
    const lines = wrapText(text, font, 10, 200);

    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(font.widthOfTextAtSize(line, 10)).toBeLessThanOrEqual(200);
    }
  });

  it('respecte les retours à la ligne explicites', () => {
    expect(wrapText('un\ndeux', font, 10, 400)).toEqual(['un', 'deux']);
  });

  it('assainit le texte avant le découpage', () => {
    expect(wrapText('L’accord', font, 10, 400)).toEqual(["L'accord"]);
  });
});
