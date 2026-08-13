import { Injectable } from '@nestjs/common';
import {
  chainEventHash,
  GENESIS_HASH,
  type JsonObject,
} from 'src/common/crypto/evidence-hash.util';
import {
  SignatureAuditRepository,
  type SignatureEventRecord,
} from './signature-audit.repository';
import type {
  SignatureEventType,
  SignatureRequestContext,
} from './signature-event.types';

export interface AppendEventInput {
  signatureId: string;
  type: SignatureEventType;
  context?: SignatureRequestContext;
  payload?: JsonObject;
}

export type ChainVerdict =
  | { valid: true; eventCount: number; headHash: string }
  | {
      valid: false;
      eventCount: number;
      headHash: string | null;
      brokenAtSequence: number;
      reason: 'hash_mismatch' | 'broken_link' | 'sequence_gap';
    };

@Injectable()
export class SignatureAuditService {
  constructor(private readonly repository: SignatureAuditRepository) {}

  /**
   * Ajoute un maillon à la chaîne d'audit et renvoie le hash de tête, que
   * l'appelant reporte sur `quote_signatures.events_head_hash`.
   *
   * Le numéro de séquence est dérivé du dernier événement en base plutôt que
   * compté côté application : deux requêtes concurrentes sur la même signature
   * (double-clic ou confirmation répétée) produiraient sinon deux fois la même
   * séquence.
   * La contrainte d'unicité en base fait échouer la seconde, ce qui est le
   * comportement voulu pour une preuve.
   */
  async append(input: AppendEventInput): Promise<SignatureEventRecord> {
    const last = await this.repository.findLastEvent(input.signatureId);
    const sequence = (last?.sequence ?? 0) + 1;
    const previousHash = last?.hash ?? GENESIS_HASH;

    const occurredAt = new Date().toISOString();
    const ip = input.context?.ip ?? null;
    const userAgent = input.context?.userAgent ?? null;
    const payload = input.payload ?? {};

    const hash = chainEventHash({
      sequence,
      type: input.type,
      occurredAt,
      ip,
      userAgent,
      payload,
      previousHash,
    });

    return this.repository.insertEvent({
      signature_id: input.signatureId,
      sequence,
      type: input.type,
      occurred_at: occurredAt,
      ip,
      user_agent: userAgent,
      payload,
      previous_hash: previousHash,
      hash,
    });
  }

  listEvents(signatureId: string): Promise<SignatureEventRecord[]> {
    return this.repository.listEvents(signatureId);
  }

  /**
   * Recalcule la chaîne complète. C'est ce que consulte la page publique de
   * vérification : un événement réécrit en base, même avec les privilèges
   * service_role, rend cette vérification négative.
   */
  async verifyChain(signatureId: string): Promise<ChainVerdict> {
    const events = await this.repository.listEvents(signatureId);
    return verifyEventChain(events);
  }
}

/**
 * Extraite du service pour rester testable sans base, et réutilisable par le
 * générateur de dossier de preuve.
 */
export function verifyEventChain(
  events: readonly SignatureEventRecord[],
): ChainVerdict {
  let previousHash = GENESIS_HASH;

  for (const [index, event] of events.entries()) {
    const expectedSequence = index + 1;

    if (event.sequence !== expectedSequence) {
      return {
        valid: false,
        eventCount: events.length,
        headHash: null,
        brokenAtSequence: expectedSequence,
        reason: 'sequence_gap',
      };
    }

    if (event.previous_hash !== previousHash) {
      return {
        valid: false,
        eventCount: events.length,
        headHash: null,
        brokenAtSequence: event.sequence,
        reason: 'broken_link',
      };
    }

    const recomputed = chainEventHash({
      sequence: event.sequence,
      type: event.type,
      occurredAt: event.occurred_at,
      ip: event.ip,
      userAgent: event.user_agent,
      payload: event.payload,
      previousHash: event.previous_hash,
    });

    if (recomputed !== event.hash) {
      return {
        valid: false,
        eventCount: events.length,
        headHash: null,
        brokenAtSequence: event.sequence,
        reason: 'hash_mismatch',
      };
    }

    previousHash = event.hash;
  }

  return {
    valid: true,
    eventCount: events.length,
    headHash: previousHash,
  };
}
