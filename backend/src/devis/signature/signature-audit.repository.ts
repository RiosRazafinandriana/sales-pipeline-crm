import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { JsonObject } from 'src/common/crypto/evidence-hash.util';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type { SignatureEventType } from './signature-event.types';

export interface SignatureEventRecord {
  id: string;
  signature_id: string;
  sequence: number;
  type: SignatureEventType;
  occurred_at: string;
  ip: string | null;
  user_agent: string | null;
  payload: JsonObject;
  previous_hash: string;
  hash: string;
}

const EVENT_COLUMNS =
  'id, signature_id, sequence, type, occurred_at, ip, user_agent, payload, previous_hash, hash';

@Injectable()
export class SignatureAuditRepository {
  private readonly logger = new Logger(SignatureAuditRepository.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
  ) {}

  async insertEvent(
    event: Omit<SignatureEventRecord, 'id'>,
  ): Promise<SignatureEventRecord> {
    const { data, error } = await this.supabase
      .from('quote_signature_events')
      .insert(event)
      .select(EVENT_COLUMNS)
      .single();

    if (error) {
      // La contrainte uq_quote_signature_events_sequence est notre garde-fou
      // contre deux événements concurrents qui se croiseraient sur le même
      // numéro de séquence et casseraient la chaîne.
      this.fail(
        'insertEvent',
        `${event.type} sur ${event.signature_id}: ${error.message}`,
        "L'événement de signature n'a pas pu être journalisé.",
      );
    }

    return data;
  }

  async listEvents(signatureId: string): Promise<SignatureEventRecord[]> {
    const { data, error } = await this.supabase
      .from('quote_signature_events')
      .select(EVENT_COLUMNS)
      .eq('signature_id', signatureId)
      .order('sequence', { ascending: true });

    if (error) {
      this.fail(
        'listEvents',
        `${signatureId}: ${error.message}`,
        "Le journal d'audit de cette signature n'a pas pu être lu.",
      );
    }

    return data ?? [];
  }

  async findLastEvent(
    signatureId: string,
  ): Promise<SignatureEventRecord | null> {
    const { data, error } = await this.supabase
      .from('quote_signature_events')
      .select(EVENT_COLUMNS)
      .eq('signature_id', signatureId)
      .order('sequence', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      this.fail(
        'findLastEvent',
        `${signatureId}: ${error.message}`,
        "Le journal d'audit de cette signature n'a pas pu être lu.",
      );
    }

    return data ?? null;
  }

  private fail(
    operation: string,
    technicalMessage: string,
    publicMessage: string,
  ): never {
    this.logger.error(`${operation}: ${technicalMessage}`);
    throw new InternalServerErrorException(publicMessage);
  }
}
