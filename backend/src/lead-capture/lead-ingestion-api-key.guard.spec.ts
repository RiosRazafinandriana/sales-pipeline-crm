import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { LeadIngestionApiKeyGuard } from './lead-ingestion-api-key.guard';

const VALID_KEY = 'a'.repeat(64);

function contextWithKey(value?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        get: (header: string) =>
          header.toLowerCase() === 'x-api-key' ? value : undefined,
      }),
    }),
  } as ExecutionContext;
}

describe('LeadIngestionApiKeyGuard', () => {
  const originalKey = process.env.LEAD_INGESTION_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.LEAD_INGESTION_API_KEY;
    } else {
      process.env.LEAD_INGESTION_API_KEY = originalKey;
    }
  });

  it('refuse de démarrer sans clé backend valide', () => {
    delete process.env.LEAD_INGESTION_API_KEY;
    expect(() => new LeadIngestionApiKeyGuard()).toThrow(
      'LEAD_INGESTION_API_KEY',
    );

    process.env.LEAD_INGESTION_API_KEY = 'trop-courte';
    expect(() => new LeadIngestionApiKeyGuard()).toThrow(
      'LEAD_INGESTION_API_KEY',
    );
  });

  it('accepte la clé configurée', () => {
    process.env.LEAD_INGESTION_API_KEY = VALID_KEY;
    const guard = new LeadIngestionApiKeyGuard();
    expect(guard.canActivate(contextWithKey(VALID_KEY))).toBe(true);
  });

  it.each([undefined, '', 'invalide', 'b'.repeat(64)])(
    'refuse une clé absente ou incorrecte',
    (providedKey) => {
      process.env.LEAD_INGESTION_API_KEY = VALID_KEY;
      const guard = new LeadIngestionApiKeyGuard();
      expect(() => guard.canActivate(contextWithKey(providedKey))).toThrow(
        UnauthorizedException,
      );
    },
  );
});
