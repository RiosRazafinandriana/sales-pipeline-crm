/**
 * Vocabulaire du journal d'audit. La liste est également contrainte en base par
 * un CHECK sur `quote_signature_events.type` : ajouter un type ici sans migration
 * ferait échouer l'insertion.
 */
export const SIGNATURE_EVENT_TYPES = [
  'link_generated',
  'email_sent',
  'document_viewed',
  'document_downloaded',
  'identity_declared',
  'otp_requested',
  'otp_failed',
  'otp_validated',
  'consent_given',
  'signature_applied',
  'evidence_sealed',
  'timestamped',
  'timestamp_skipped',
  'refused',
  'legacy_acceptance',
] as const;

export type SignatureEventType = (typeof SIGNATURE_EVENT_TYPES)[number];

/**
 * Contexte de la requête publique à l'origine d'un événement.
 *
 * L'IP et le user-agent sont les deux indices matériels du faisceau de preuve :
 * ils sont capturés à chaque étape du tunnel, jamais reconstitués après coup.
 */
export interface SignatureRequestContext {
  ip: string | null;
  userAgent: string | null;
}
