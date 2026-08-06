import {
  amountInFrenchWords,
  integerInFrenchWords,
} from './amount-in-words.util';

describe('integerInFrenchWords', () => {
  it.each([
    [0, 'zéro'],
    [7, 'sept'],
    [16, 'seize'],
    [17, 'dix-sept'],
    [20, 'vingt'],
    [21, 'vingt et un'],
    [22, 'vingt-deux'],
    [60, 'soixante'],
    [70, 'soixante-dix'],
    [71, 'soixante et onze'],
    [72, 'soixante-douze'],
    [79, 'soixante-dix-neuf'],
    [80, 'quatre-vingts'],
    [81, 'quatre-vingt-un'],
    [90, 'quatre-vingt-dix'],
    [91, 'quatre-vingt-onze'],
    [99, 'quatre-vingt-dix-neuf'],
  ])('convertit %i', (value, expected) => {
    expect(integerInFrenchWords(value)).toBe(expected);
  });

  it.each([
    [100, 'cent'],
    [101, 'cent un'],
    [180, 'cent quatre-vingts'],
    [200, 'deux cents'],
    [201, 'deux cent un'],
    [999, 'neuf cent quatre-vingt-dix-neuf'],
  ])('accorde « cent » correctement pour %i', (value, expected) => {
    expect(integerInFrenchWords(value)).toBe(expected);
  });

  it.each([
    [1000, 'mille'],
    [1001, 'mille un'],
    [1200, 'mille deux cents'],
    [2000, 'deux mille'],
    [12_500, 'douze mille cinq cents'],
    [
      999_999,
      'neuf cent quatre-vingt-dix-neuf mille neuf cent quatre-vingt-dix-neuf',
    ],
  ])('laisse « mille » invariable pour %i', (value, expected) => {
    expect(integerInFrenchWords(value)).toBe(expected);
  });

  // « mille » est un numéral : vingt et cent restent invariables devant lui.
  it.each([
    [80_000, 'quatre-vingt mille'],
    [180_000, 'cent quatre-vingt mille'],
    [200_000, 'deux cent mille'],
  ])(
    'n’accorde pas vingt ni cent devant « mille » pour %i',
    (value, expected) => {
      expect(integerInFrenchWords(value)).toBe(expected);
    },
  );

  // « million » est un nom : l'accord se fait, contrairement à « mille ».
  it.each([
    [1_000_000, 'un million'],
    [2_000_000, 'deux millions'],
    [1_250_000, 'un million deux cent cinquante mille'],
    [80_000_000, 'quatre-vingts millions'],
    [200_000_000, 'deux cents millions'],
  ])('accorde « million » pour %i', (value, expected) => {
    expect(integerInFrenchWords(value)).toBe(expected);
  });

  it('refuse un montant hors plage plutôt que de produire un texte faux', () => {
    expect(() => integerInFrenchWords(-1)).toThrow(RangeError);
    expect(() => integerInFrenchWords(1_000_000_000)).toThrow(RangeError);
    expect(() => integerInFrenchWords(12.5)).toThrow(RangeError);
  });
});

describe('amountInFrenchWords', () => {
  it.each([
    [1, 'un euro'],
    [2, 'deux euros'],
    [12_500, 'douze mille cinq cents euros'],
    [1500.5, 'mille cinq cents euros et cinquante centimes'],
    [99.01, 'quatre-vingt-dix-neuf euros et un centime'],
  ])('convertit %d', (value, expected) => {
    expect(amountInFrenchWords(value)).toBe(expected);
  });

  it('arrondit au centime sans dériver sur les flottants', () => {
    expect(amountInFrenchWords(0.1 + 0.2)).toBe('zéro euro et trente centimes');
  });
});
