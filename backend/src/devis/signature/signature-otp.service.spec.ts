import { ForbiddenException } from '@nestjs/common';
import { hashOtpCode } from 'src/common/crypto/otp.util';
import {
  MAX_OTP_ATTEMPTS,
  MAX_OTP_SENDS,
  OTP_TTL_MINUTES,
  SignatureOtpService,
} from './signature-otp.service';
import type {
  QuoteSignatureRecord,
  SignaturePatch,
  SignatureRepository,
} from './signature.repository';

function buildSignature(
  overrides: Partial<QuoteSignatureRecord> = {},
): QuoteSignatureRecord {
  return {
    id: 'signature-1',
    devis_id: 'devis-1',
    project_id: 'project-1',
    status: 'identified',
    signer_full_name: 'Camille Roux',
    signer_role: 'Gérante',
    signer_email: 'camille@example.test',
    signer_phone_last4: '4512',
    consent_text: null,
    handwritten_mention: null,
    signature_image_path: null,
    source_document_path: 'project-1/lead-1/devis-1.pdf',
    source_document_sha256: null,
    signed_document_path: null,
    signed_document_sha256: null,
    evidence_document_path: null,
    evidence_document_sha256: null,
    otp_hash: null,
    otp_expires_at: null,
    otp_attempts: 0,
    otp_sent_count: 0,
    otp_channel: null,
    signed_at: null,
    tsa_token: null,
    tsa_authority: null,
    tsa_generated_at: null,
    events_head_hash: null,
    created_at: '2026-08-05T09:00:00.000Z',
    updated_at: '2026-08-05T09:00:00.000Z',
    ...overrides,
  };
}

describe('SignatureOtpService', () => {
  let patches: SignaturePatch[];
  let attempts: number;
  let service: SignatureOtpService;

  beforeEach(() => {
    patches = [];
    attempts = 0;

    const repository = {
      update: jest.fn((_id: string, patch: SignaturePatch) => {
        patches.push(patch);
        return Promise.resolve(buildSignature());
      }),
      consumeOtpAttempt: jest.fn(() => {
        attempts += 1;
        return Promise.resolve(attempts);
      }),
    } as unknown as SignatureRepository;

    service = new SignatureOtpService(repository);
  });

  describe('issue', () => {
    it('émet un code à six chiffres et n’en persiste que le hash', async () => {
      const code = await service.issue(buildSignature());

      expect(code).toMatch(/^\d{6}$/);
      expect(patches).toHaveLength(1);
      expect(patches[0].otp_hash).toBeDefined();
      expect(patches[0].otp_hash).not.toContain(code);
    });

    it('date l’expiration à la durée de vie prévue', async () => {
      const before = Date.now();
      await service.issue(buildSignature());

      const expiresAt = new Date(patches[0].otp_expires_at as string).getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(
        before + OTP_TTL_MINUTES * 60_000,
      );
      expect(expiresAt).toBeLessThanOrEqual(
        Date.now() + OTP_TTL_MINUTES * 60_000,
      );
    });

    it('remet le compteur d’essais à zéro, le code précédent étant invalidé', async () => {
      await service.issue(
        buildSignature({ otp_attempts: 2, otp_sent_count: 1 }),
      );

      expect(patches[0].otp_attempts).toBe(0);
      expect(patches[0].otp_sent_count).toBe(2);
    });

    it('refuse un renvoi au-delà du plafond', async () => {
      await expect(
        service.issue(buildSignature({ otp_sent_count: MAX_OTP_SENDS })),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('verify', () => {
    const code = '123456';
    let hash: string;

    beforeAll(async () => {
      hash = await hashOtpCode(code);
    });

    function withCode(
      overrides: Partial<QuoteSignatureRecord> = {},
    ): QuoteSignatureRecord {
      return buildSignature({
        otp_hash: hash,
        otp_expires_at: new Date(Date.now() + 60_000).toISOString(),
        ...overrides,
      });
    }

    it('accepte le bon code et le consomme', async () => {
      expect(await service.verify(withCode(), code)).toEqual({ ok: true });
      expect(patches.at(-1)).toEqual({ otp_hash: null, otp_expires_at: null });
    });

    it('rejette un mauvais code et décompte l’essai', async () => {
      expect(await service.verify(withCode(), '000000')).toEqual({
        ok: false,
        reason: 'mismatch',
      });
      expect(attempts).toBe(1);
    });

    it('rejette un code expiré sans consommer d’essai', async () => {
      const expired = withCode({
        otp_expires_at: new Date(Date.now() - 1_000).toISOString(),
      });

      expect(await service.verify(expired, code)).toEqual({
        ok: false,
        reason: 'expired',
      });
      expect(attempts).toBe(0);
    });

    it('rejette quand le plafond d’essais est atteint, même avec le bon code', async () => {
      const exhausted = withCode({ otp_attempts: MAX_OTP_ATTEMPTS });

      expect(await service.verify(exhausted, code)).toEqual({
        ok: false,
        reason: 'too_many_attempts',
      });
      expect(attempts).toBe(0);
    });

    it('rejette quand aucun code n’a été émis', async () => {
      expect(await service.verify(buildSignature(), code)).toEqual({
        ok: false,
        reason: 'no_code',
      });
    });
  });
});
