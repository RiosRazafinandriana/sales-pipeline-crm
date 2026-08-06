import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  generateOtpCode,
  hashOtpCode,
  verifyOtpCode,
} from 'src/common/crypto/otp.util';
import {
  SignatureRepository,
  type QuoteSignatureRecord,
} from './signature.repository';

/**
 * Durée de vie volontairement courte : le code n'a de valeur probante que s'il
 * atteste d'une action contemporaine de la signature.
 */
export const OTP_TTL_MINUTES = 10;

/** Renvois autorisés, pour couvrir un mail perdu sans ouvrir un oracle. */
export const MAX_OTP_SENDS = 3;

/** Essais autorisés par code émis. */
export const MAX_OTP_ATTEMPTS = 3;

export type OtpVerdict =
  | { ok: true }
  | {
      ok: false;
      reason: 'no_code' | 'expired' | 'too_many_attempts' | 'mismatch';
    };

@Injectable()
export class SignatureOtpService {
  constructor(private readonly repository: SignatureRepository) {}

  /**
   * Émet un nouveau code et renvoie sa valeur en clair, à usage unique et
   * immédiat : elle sert à composer le message et n'est jamais persistée.
   */
  async issue(signature: QuoteSignatureRecord): Promise<string> {
    if (signature.otp_sent_count >= MAX_OTP_SENDS) {
      throw new ForbiddenException(
        'Le nombre maximal de renvois de code a été atteint. Contactez votre interlocuteur commercial.',
      );
    }

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60_000);

    await this.repository.update(signature.id, {
      otp_hash: await hashOtpCode(code),
      otp_expires_at: expiresAt.toISOString(),
      // Le compteur d'essais repart à zéro : les essais portaient sur le code
      // précédent, qui vient d'être invalidé.
      otp_attempts: 0,
      otp_sent_count: signature.otp_sent_count + 1,
      otp_channel: 'email',
      status: 'otp_sent',
    });

    return code;
  }

  /**
   * L'essai est décompté avant la comparaison : une interruption après la
   * comparaison mais avant l'écriture rendrait sinon les essais gratuits.
   */
  async verify(
    signature: QuoteSignatureRecord,
    code: string,
  ): Promise<OtpVerdict> {
    if (!signature.otp_hash || !signature.otp_expires_at) {
      return { ok: false, reason: 'no_code' };
    }

    if (new Date(signature.otp_expires_at).getTime() < Date.now()) {
      return { ok: false, reason: 'expired' };
    }

    if (signature.otp_attempts >= MAX_OTP_ATTEMPTS) {
      return { ok: false, reason: 'too_many_attempts' };
    }

    const attempts = await this.repository.consumeOtpAttempt(signature.id);
    if (attempts > MAX_OTP_ATTEMPTS) {
      return { ok: false, reason: 'too_many_attempts' };
    }

    if (!(await verifyOtpCode(code, signature.otp_hash))) {
      return { ok: false, reason: 'mismatch' };
    }

    // Consommation du code : il ne doit pas pouvoir resservir, y compris si la
    // suite du scellement échoue et que le signataire recommence.
    await this.repository.update(signature.id, {
      otp_hash: null,
      otp_expires_at: null,
    });

    return { ok: true };
  }
}
