import {
  canonicalJson,
  chainEventHash,
  GENESIS_HASH,
  sha256Hex,
  type ChainedEventInput,
} from './evidence-hash.util';

describe('evidence-hash.util', () => {
  const baseEvent: ChainedEventInput = {
    sequence: 1,
    type: 'otp_validated',
    occurredAt: '2026-08-05T10:00:00.000Z',
    ip: '203.0.113.7',
    userAgent: 'Mozilla/5.0',
    payload: { channel: 'email' },
    previousHash: GENESIS_HASH,
  };

  describe('canonicalJson', () => {
    it('produit la même sortie quel que soit l’ordre d’insertion des clés', () => {
      expect(canonicalJson({ b: 1, a: 2 })).toBe(canonicalJson({ a: 2, b: 1 }));
    });

    it('trie les clés à tous les niveaux d’imbrication', () => {
      expect(canonicalJson({ outer: { z: 1, a: 2 } })).toBe(
        '{"outer":{"a":2,"z":1}}',
      );
    });

    it('préserve l’ordre des tableaux, qui est signifiant', () => {
      expect(canonicalJson([2, 1])).toBe('[2,1]');
    });
  });

  describe('chainEventHash', () => {
    it('est déterministe', () => {
      expect(chainEventHash(baseEvent)).toBe(chainEventHash(baseEvent));
    });

    it('change si un champ du journal est altéré', () => {
      const reference = chainEventHash(baseEvent);

      expect(chainEventHash({ ...baseEvent, ip: '203.0.113.8' })).not.toBe(
        reference,
      );
      expect(chainEventHash({ ...baseEvent, type: 'otp_failed' })).not.toBe(
        reference,
      );
      expect(
        chainEventHash({
          ...baseEvent,
          occurredAt: '2026-08-05T10:00:00.001Z',
        }),
      ).not.toBe(reference);
      expect(
        chainEventHash({ ...baseEvent, payload: { channel: 'sms' } }),
      ).not.toBe(reference);
    });

    it('change si le maillon précédent change, ce qui propage toute altération', () => {
      expect(
        chainEventHash({ ...baseEvent, previousHash: sha256Hex('autre') }),
      ).not.toBe(chainEventHash(baseEvent));
    });

    // Régression : le hachage était calculé avec la sortie de `toISOString()`,
    // qui se termine par `Z`, puis recalculé depuis une colonne TIMESTAMPTZ que
    // PostgreSQL restitue en `+00:00`. Aucune chaîne ne se vérifiait en base,
    // alors que tous les tests passaient sur des doubles en mémoire.
    it('produit la même empreinte quelle que soit l’écriture de l’horodatage', () => {
      const reference = chainEventHash({
        ...baseEvent,
        occurredAt: '2026-08-06T12:53:37.618Z',
      });

      expect(
        chainEventHash({
          ...baseEvent,
          occurredAt: '2026-08-06T12:53:37.618+00:00',
        }),
      ).toBe(reference);

      // Même instant exprimé dans un autre fuseau.
      expect(
        chainEventHash({
          ...baseEvent,
          occurredAt: '2026-08-06T14:53:37.618+02:00',
        }),
      ).toBe(reference);
    });

    it('distingue toujours deux instants réellement différents', () => {
      expect(
        chainEventHash({
          ...baseEvent,
          occurredAt: '2026-08-06T12:53:37.618+00:00',
        }),
      ).not.toBe(
        chainEventHash({
          ...baseEvent,
          occurredAt: '2026-08-06T12:53:37.619+00:00',
        }),
      );
    });

    it('refuse un horodatage illisible plutôt que de hacher n’importe quoi', () => {
      expect(() =>
        chainEventHash({ ...baseEvent, occurredAt: 'pas une date' }),
      ).toThrow(RangeError);
    });

    it('ne confond pas deux événements dont les champs sont décalés', () => {
      // Sans préfixe de longueur, ces deux événements se concaténeraient à
      // l'identique et partageraient le même hash.
      const left = chainEventHash({
        ...baseEvent,
        ip: '1.1.1.1',
        userAgent: 'Chrome',
      });
      const right = chainEventHash({
        ...baseEvent,
        ip: '1.1.1.1Chrome',
        userAgent: '',
      });

      expect(left).not.toBe(right);
    });
  });
});
