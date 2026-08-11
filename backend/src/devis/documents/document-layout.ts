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
 * Plancher du contenu sur la page qui porte la signature : totaux et conditions
 * doivent s'arrêter au-dessus, sous peine de recouvrir le bloc.
 *
 * Le devis n'est pas contraint à une seule page : un tableau de prestations
 * long pagine normalement. Seule la dernière page réserve cette zone, et si le
 * contenu ne lui laisse pas la place, une page de plus est ouverte.
 */
export const CONTENT_FLOOR = SIGNATURE_BLOCK_TOP + 10;

/** Bornes des textes libres, inchangées : elles ne servent pas la pagination. */
export const MAX_INTRODUCTION_LINES = 6;
export const MAX_TERMS_LINES = 7;

/** Hauteur consommée par le bloc des totaux, marge de séparation comprise. */
export const TOTALS_BLOCK_HEIGHT = 126;
