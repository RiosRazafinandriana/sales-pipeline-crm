import {
  buildConsentText,
  buildExpectedMention,
  mentionMatches,
  normalizeMention,
  type ConsentSubject,
} from './signature-consent';

const subject: ConsentSubject = {
  quoteNumber: 'DEV-2026-A1B2C3D4',
  amountTtc: 12_500,
  currency: 'EUR',
};

describe('buildExpectedMention', () => {
  it('porte la somme en toutes lettres et en chiffres', () => {
    const mention = buildExpectedMention(subject);

    expect(mention).toContain('douze mille cinq cents');
    expect(mention).toContain('12');
    expect(mention).toContain('500');
    expect(mention).toContain('Bon pour accord');
  });
});

describe('buildConsentText', () => {
  it('rappelle le numéro de devis et le montant engagés', () => {
    const text = buildConsentText(subject);

    expect(text).toContain('DEV-2026-A1B2C3D4');
    expect(text).toContain('conditions générales de vente');
    expect(text).toContain('signature manuscrite');
  });
});

describe('mentionMatches', () => {
  const expected = buildExpectedMention(subject);

  it('accepte la mention recopiée à l’identique', () => {
    expect(mentionMatches(expected, expected)).toBe(true);
  });

  it('tolère la casse, les accents et les traits d’union', () => {
    const typed = expected.toUpperCase().replace(/-/g, ' ').replace(/é/gi, 'e');

    expect(mentionMatches(typed, expected)).toBe(true);
  });

  it('tolère les espaces surnuméraires', () => {
    expect(
      mentionMatches(`  ${expected.replace(/ /g, '   ')}  `, expected),
    ).toBe(true);
  });

  it('refuse une mention dont le montant diffère', () => {
    const other = buildExpectedMention({ ...subject, amountTtc: 1250 });

    expect(mentionMatches(other, expected)).toBe(false);
  });

  it('refuse une mention tronquée', () => {
    expect(mentionMatches('Bon pour accord', expected)).toBe(false);
  });
});

describe('normalizeMention', () => {
  it('est idempotente', () => {
    const once = normalizeMention(buildExpectedMention(subject));

    expect(normalizeMention(once)).toBe(once);
  });
});
