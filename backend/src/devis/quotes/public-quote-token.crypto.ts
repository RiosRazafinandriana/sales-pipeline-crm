import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const TOKEN_VERSION = 'v1';

function getEncryptionKey(): Buffer {
  const secret =
    process.env.PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY ??
    process.env.MAIL_TOKEN_ENCRYPTION_KEY ??
    process.env.JWT_ACCESS_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'PUBLIC_QUOTE_TOKEN_ENCRYPTION_KEY doit contenir au moins 32 caractères.',
    );
  }

  return createHash('sha256').update(secret, 'utf8').digest();
}

export function encryptPublicQuoteToken(token: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ]);

  return [
    TOKEN_VERSION,
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptPublicQuoteToken(payload: string): string {
  const [version, ivValue, authTagValue, encryptedValue] = payload.split('.');

  if (
    version !== TOKEN_VERSION ||
    !ivValue ||
    !authTagValue ||
    !encryptedValue
  ) {
    throw new Error('Format de token public de devis invalide.');
  }

  const decipher = createDecipheriv(
    ALGORITHM,
    getEncryptionKey(),
    Buffer.from(ivValue, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(authTagValue, 'base64url'));

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedValue, 'base64url')),
    decipher.final(),
  ]).toString('utf8');
}
