import { randomInt } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { BCRYPT_ROUNDS } from 'src/auth/auth.constants';

export const OTP_LENGTH = 6;

/**
 * `randomInt` tire uniformément dans l'intervalle demandé. Un
 * `randomBytes(...) % 1000000` introduirait un biais modulo qui rendrait
 * certains codes plus probables que d'autres.
 */
export function generateOtpCode(): string {
  return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
}

export function hashOtpCode(code: string): Promise<string> {
  return bcrypt.hash(code, BCRYPT_ROUNDS);
}

/**
 * bcrypt compare à temps constant. Le coût de vérification (~100 ms) est ici un
 * atout : il plafonne le débit d'une attaque par force brute sur un code à six
 * chiffres, en complément du compteur de tentatives et du throttler.
 */
export function verifyOtpCode(code: string, hash: string): Promise<boolean> {
  return bcrypt.compare(code, hash);
}
