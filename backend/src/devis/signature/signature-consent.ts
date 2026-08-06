import { amountInFrenchWords } from './amount-in-words.util';

export interface ConsentSubject {
  quoteNumber: string;
  amountTtc: number;
  currency: string;
}

function formatAmount(amount: number, currency: string): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Mention que le signataire recopie au clavier.
 *
 * Dans l'esprit de l'article 1376 du Code civil : la somme en toutes lettres et
 * en chiffres. Recopier prend quelques secondes, et c'est précisément ce qui
 * distingue un engagement délibéré d'un clic réflexe sur un bouton.
 */
export function buildExpectedMention(subject: ConsentSubject): string {
  const digits = formatAmount(subject.amountTtc, subject.currency);
  const words = amountInFrenchWords(subject.amountTtc);

  return `Bon pour accord, lu et approuvé, pour la somme de ${words} toutes taxes comprises (${digits}).`;
}

/**
 * Texte exact du consentement, figé dans la preuve.
 *
 * Sans lui, on saurait qu'une case a été cochée mais pas à quoi le signataire a
 * consenti, ce qui est précisément la question posée en cas de litige.
 */
export function buildConsentText(subject: ConsentSubject): string {
  const digits = formatAmount(subject.amountTtc, subject.currency);

  return [
    `J'accepte le devis n° ${subject.quoteNumber} d'un montant de ${digits} toutes taxes comprises,`,
    'ainsi que les conditions générales de vente qui y sont annexées.',
    "Je reconnais que ma signature électronique, l'horodatage de cette acceptation,",
    'mon adresse IP et le journal des étapes de ce parcours constituent la preuve de mon consentement,',
    "et qu'ils ont entre les parties la même valeur qu'une signature manuscrite.",
  ].join(' ');
}

/**
 * Comparaison tolérante à la mise en forme : casse, accents, traits d'union et
 * espaces multiples.
 *
 * Exiger le caractère près ferait échouer des signataires de bonne foi sur un
 * trait d'union, sans rien ajouter à la preuve : ce qui compte est que la somme
 * ait été recopiée, pas sa typographie.
 */
export function normalizeMention(value: string): string {
  return (
    value
      .normalize('NFD')
      // Diacritiques combinantes isolées par la décomposition NFD.
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      // Traits d'union ASCII et typographiques.
      .replace(/[-‐-―]/g, ' ')
      .replace(/[^a-z0-9€.,()]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

export function mentionMatches(typed: string, expected: string): boolean {
  return normalizeMention(typed) === normalizeMention(expected);
}
