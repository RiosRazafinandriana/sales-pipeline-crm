import type { PDFFont } from 'pdf-lib';

/**
 * Les polices standard de pdf-lib sont encodées en WinAnsi et lèvent une erreur
 * sur tout caractère hors de ce jeu. Le dossier de preuve contient du texte
 * saisi par le signataire : un guillemet typographique collé depuis un
 * traitement de texte ferait échouer la génération, donc la signature.
 *
 * Les motifs sont construits via `RegExp` à partir de chaînes échappées plutôt
 * qu'écrits en littéraux : ces caractères sont indiscernables à la relecture,
 * survivent mal aux copier-coller, et certains sont refusés tels quels dans une
 * expression régulière.
 */
const REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  // Apostrophes typographiques.
  [new RegExp('[‘’‛]', 'g'), "'"],
  // Guillemets anglais.
  [new RegExp('[“”„]', 'g'), '"'],
  // Tirets, du quart-cadratin au tiret horizontal.
  [new RegExp('[‐-―]', 'g'), '-'],
  // Points de suspension en un seul caractère.
  [new RegExp('…', 'g'), '...'],
  // Espaces insécable, fine, et fine insécable : les traitements de texte les
  // insèrent devant les unités et les ponctuations doubles.
  [new RegExp('[   ]', 'g'), ' '],
  // Le symbole euro n'appartient pas au jeu WinAnsi de pdf-lib.
  [new RegExp('€', 'g'), 'EUR'],
];

/** Tout ce qui sort de WinAnsi, le retour à la ligne excepté. */
const OUT_OF_RANGE = new RegExp('[^\\n -ÿ]', 'g');

export function toWinAnsi(value: string): string {
  const normalized = REPLACEMENTS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    value,
  );

  // Filet de sécurité : ce qui reste hors jeu devient un point d'interrogation
  // plutôt que de faire échouer le rendu du document.
  //
  // Le retour à la ligne est préservé : il porte la mise en page et il est
  // interprété par `wrapText`, jamais rendu tel quel.
  return normalized.replace(/\t/g, ' ').replace(OUT_OF_RANGE, '?');
}

export function wrapText(
  value: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];

  for (const paragraph of toWinAnsi(value).split('\n')) {
    let current = '';

    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;

      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) lines.push(current);
      current = word;
    }

    lines.push(current);
  }

  return lines;
}
