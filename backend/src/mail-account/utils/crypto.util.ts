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
  const secret = process.env.MAIL_TOKEN_ENCRYPTION_KEY;

  if (!secret || secret.length < 32) {
    throw new Error(
      'MAIL_TOKEN_ENCRYPTION_KEY doit contenir au moins 32 caractères.',
    );
  }

  return createHash('sha256').update(secret, 'utf8').digest();
}

export function encrypt(value: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, getEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    TOKEN_VERSION,
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decrypt(payload: string): string {
  const [version, ivValue, authTagValue, encryptedValue] = payload.split('.');

  if (
    version !== TOKEN_VERSION ||
    !ivValue ||
    !authTagValue ||
    !encryptedValue
  ) {
    throw new Error('Format de jeton chiffré invalide.');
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
