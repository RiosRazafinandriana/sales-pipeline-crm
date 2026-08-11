/**
 * Géométrie commune au devis et à son scellement.
 *
 * Le devis est produit à sa création ; la signature y est apposée bien plus
 * tard, par un autre service, sur un fichier déjà archivé. Sans emplacement
 * convenu à l'avance, le second écrirait par-dessus le premier. Ces coordonnées
 * sont donc le contrat entre `QuoteDocumentService`, qui réserve la zone, et
 * `SignedDocumentService`, qui la remplit.
 *
 * Les changer casse l'alignement des devis déjà émis mais non encore signés :
 * leur zone réservée reste là où elle a été dessinée.
 */

export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;
export const MARGIN = 48;
export const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

/** Filet et mentions de pied de page, sous la zone de signature. */
export const FOOTER_RULE_Y = 48;

export const SIGNATURE_BLOCK = {
  x: MARGIN,
  bottom: 60,
  width: CONTENT_WIDTH,
  height: 112,
} as const;

export const SIGNATURE_BLOCK_TOP =
  SIGNATURE_BLOCK.bottom + SIGNATURE_BLOCK.height;

/**
 * Plancher du contenu du devis : lignes, totaux et conditions doivent s'arrêter
 * au-dessus, sous peine de recouvrir la signature.
 */
export const CONTENT_FLOOR = SIGNATURE_BLOCK_TOP + 10;

/**
 * Le devis tient sur une seule page de contenu, exigence du client. Les textes
 * libres sont donc bornés : sans cela, une introduction ou des conditions
 * longues repousseraient les lignes hors de la page.
 */
export const MAX_INTRODUCTION_LINES = 4;
export const MAX_TERMS_LINES = 4;

/** Hauteur consommée par le bloc des totaux, marge de séparation comprise. */
export const TOTALS_BLOCK_HEIGHT = 126;

/** Hauteur de l'en-tête du tableau des lignes. */
export const LINE_HEADER_HEIGHT = 24;
