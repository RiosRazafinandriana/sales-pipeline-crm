const UNITS = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
];

const TENS: Record<number, string> = {
  2: 'vingt',
  3: 'trente',
  4: 'quarante',
  5: 'cinquante',
  6: 'soixante',
};

/**
 * `suppressPlural` traduit la règle d'accord de « vingt » et « cent » : ils
 * prennent un s quand ils sont multipliés et terminent le nombre, mais restent
 * invariables devant un autre numéral. D'où « quatre-vingt mille » face à
 * « quatre-vingts millions », « million » étant un nom et non un numéral.
 */
function belowHundred(value: number, suppressPlural = false): string {
  if (value < 20) return UNITS[value];

  const tens = Math.floor(value / 10);
  const unit = value % 10;

  // 70-79 et 90-99 se construisent sur 60 et 80 augmentés de 10 à 19.
  if (tens === 7 || tens === 9) {
    const base = tens === 7 ? 'soixante' : 'quatre-vingt';
    const remainder = UNITS[10 + unit];
    // « soixante et onze » mais « quatre-vingt-onze » : quatre-vingt ne prend
    // jamais la conjonction.
    return unit === 1 && tens === 7
      ? `${base} et ${remainder}`
      : `${base}-${remainder}`;
  }

  if (tens === 8) {
    if (unit !== 0) return `quatre-vingt-${UNITS[unit]}`;
    return suppressPlural ? 'quatre-vingt' : 'quatre-vingts';
  }

  const base = TENS[tens];
  if (unit === 0) return base;
  if (unit === 1) return `${base} et un`;
  return `${base}-${UNITS[unit]}`;
}

function belowThousand(value: number, suppressPlural = false): string {
  if (value < 100) return belowHundred(value, suppressPlural);

  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  const prefix =
    hundreds === 1
      ? 'cent'
      : `${UNITS[hundreds]} cent${remainder === 0 && !suppressPlural ? 's' : ''}`;

  return remainder === 0
    ? prefix
    : `${prefix} ${belowHundred(remainder, suppressPlural)}`;
}

/** Entiers de 0 à 999 999 999, ce qui couvre très largement un montant de devis. */
export function integerInFrenchWords(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > 999_999_999) {
    throw new RangeError(`Montant hors plage convertible: ${value}`);
  }

  if (value < 1000) return belowThousand(value);

  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1000);
  const remainder = value % 1000;

  const parts: string[] = [];

  if (millions > 0) {
    // « million » est un nom : il s'accorde, contrairement à « mille ».
    parts.push(`${belowThousand(millions)} million${millions > 1 ? 's' : ''}`);
  }

  if (thousands > 0) {
    parts.push(
      thousands === 1 ? 'mille' : `${belowThousand(thousands, true)} mille`,
    );
  }

  if (remainder > 0) {
    parts.push(belowThousand(remainder));
  }

  return parts.join(' ');
}

/**
 * Montant en toutes lettres, centimes compris.
 *
 * Sert la mention que le signataire recopie, dans l'esprit de l'article 1376 du
 * Code civil : la somme en toutes lettres et en chiffres.
 */
export function amountInFrenchWords(amount: number): string {
  const cents = Math.round(amount * 100);
  const wholePart = Math.floor(cents / 100);
  const centPart = cents % 100;

  const euros = `${integerInFrenchWords(wholePart)} euro${wholePart > 1 ? 's' : ''}`;

  if (centPart === 0) return euros;

  return `${euros} et ${integerInFrenchWords(centPart)} centime${centPart > 1 ? 's' : ''}`;
}
