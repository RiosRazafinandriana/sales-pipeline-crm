import {
  chainEventHash,
  GENESIS_HASH,
} from 'src/common/crypto/evidence-hash.util';
import type { SignatureEventRecord } from './signature-audit.repository';
import { verifyEventChain } from './signature-audit.service';
import type { SignatureEventType } from './signature-event.types';

function buildChain(
  types: readonly SignatureEventType[],
): SignatureEventRecord[] {
  let previousHash = GENESIS_HASH;

  return types.map((type, index) => {
    const sequence = index + 1;
    const occurredAt = new Date(
      Date.UTC(2026, 7, 5, 10, sequence, 0),
    ).toISOString();
    const payload = { step: sequence };

    const hash = chainEventHash({
      sequence,
      type,
      occurredAt,
      ip: '203.0.113.7',
      userAgent: 'Mozilla/5.0',
      payload,
      previousHash,
    });

    const event: SignatureEventRecord = {
      id: `event-${sequence}`,
      signature_id: 'signature-1',
      sequence,
      type,
      occurred_at: occurredAt,
      ip: '203.0.113.7',
      user_agent: 'Mozilla/5.0',
      payload,
      previous_hash: previousHash,
      hash,
    };

    previousHash = hash;
    return event;
  });
}

describe('verifyEventChain', () => {
  const nominal: readonly SignatureEventType[] = [
    'email_sent',
    'document_viewed',
    'identity_declared',
    'otp_requested',
    'otp_validated',
    'consent_given',
    'signature_applied',
  ];

  it('valide une chaîne intacte', () => {
    const events = buildChain(nominal);
    const verdict = verifyEventChain(events);

    expect(verdict.valid).toBe(true);
    expect(verdict.eventCount).toBe(nominal.length);
    expect(verdict.headHash).toBe(events[events.length - 1].hash);
  });

  it('valide une chaîne vide', () => {
    expect(verifyEventChain([])).toEqual({
      valid: true,
      eventCount: 0,
      headHash: GENESIS_HASH,
    });
  });

  it('détecte un événement dont le contenu a été réécrit', () => {
    const events = buildChain(nominal);
    // Scénario : quelqu'un maquille l'IP du signataire directement en base.
    events[3] = { ...events[3], ip: '198.51.100.1' };

    expect(verifyEventChain(events)).toMatchObject({
      valid: false,
      reason: 'hash_mismatch',
      brokenAtSequence: 4,
    });
  });

  it('détecte un événement supprimé au milieu de la chaîne', () => {
    const events = buildChain(nominal);
    events.splice(2, 1);

    expect(verifyEventChain(events)).toMatchObject({
      valid: false,
      reason: 'sequence_gap',
      brokenAtSequence: 3,
    });
  });

  it('détecte un événement inséré après coup', () => {
    const events = buildChain(nominal);
    const [forged] = buildChain(['otp_validated']);
    events.splice(2, 0, { ...forged, sequence: 3 });

    expect(verifyEventChain(events).valid).toBe(false);
  });

  it('détecte une chaîne recalculée dont le maillon amont a été débranché', () => {
    const events = buildChain(nominal);
    events[2] = { ...events[2], previous_hash: GENESIS_HASH };

    expect(verifyEventChain(events)).toMatchObject({
      valid: false,
      reason: 'broken_link',
      brokenAtSequence: 3,
    });
  });
});
