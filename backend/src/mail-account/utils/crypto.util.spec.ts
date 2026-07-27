import { decrypt, encrypt } from './crypto.util';

describe('crypto.util', () => {
  const originalKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.MAIL_TOKEN_ENCRYPTION_KEY =
      'test-only-mail-token-encryption-key-32-chars';
  });

  afterAll(() => {
    if (originalKey === undefined) {
      delete process.env.MAIL_TOKEN_ENCRYPTION_KEY;
    } else {
      process.env.MAIL_TOKEN_ENCRYPTION_KEY = originalKey;
    }
  });

  it('round-trips an encrypted refresh token', () => {
    const encrypted = encrypt('google-refresh-token');

    expect(encrypted).not.toContain('google-refresh-token');
    expect(decrypt(encrypted)).toBe('google-refresh-token');
  });

  it('rejects a modified encrypted value', () => {
    const encrypted = encrypt('google-refresh-token');
    const tampered = `${encrypted.slice(0, -1)}x`;

    expect(() => decrypt(tampered)).toThrow();
  });
});
