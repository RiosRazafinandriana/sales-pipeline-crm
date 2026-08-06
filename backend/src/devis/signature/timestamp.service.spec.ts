import { createHash } from 'node:crypto';
import { buildTimeStampRequest, TimestampService } from './timestamp.service';

const DIGEST = createHash('sha256').update('dossier de preuve').digest('hex');

describe('buildTimeStampRequest', () => {
  it('produit une SEQUENCE DER bien formée', () => {
    const request = buildTimeStampRequest(DIGEST);

    expect(request[0]).toBe(0x30);
    // Longueur courte (< 128 octets) : l'octet de longueur vaut la taille du
    // contenu, et l'ensemble fait deux octets de plus.
    expect(request[1]).toBe(request.length - 2);
  });

  it('embarque la version 1', () => {
    const request = buildTimeStampRequest(DIGEST);

    expect(request.subarray(2, 5)).toEqual(Buffer.from([0x02, 0x01, 0x01]));
  });

  it("embarque l'OID SHA-256 et l'empreinte fournie", () => {
    const request = buildTimeStampRequest(DIGEST);
    const sha256Oid = Buffer.from([
      0x06, 0x09, 0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01,
    ]);

    expect(request.includes(sha256Oid)).toBe(true);
    expect(request.includes(Buffer.from(DIGEST, 'hex'))).toBe(true);
  });

  it('demande le certificat de l’autorité, sans lequel le jeton est invérifiable', () => {
    const request = buildTimeStampRequest(DIGEST);

    expect(request.subarray(-3)).toEqual(Buffer.from([0x01, 0x01, 0xff]));
  });

  it('produit un nonce différent à chaque appel, pour interdire le rejeu', () => {
    const first = buildTimeStampRequest(DIGEST);
    const second = buildTimeStampRequest(DIGEST);

    expect(first.equals(second)).toBe(false);
  });

  it('encode un nonce toujours positif', () => {
    // Un INTEGER DER dont le bit de poids fort est à 1 serait interprété comme
    // négatif par l'autorité et la requête serait rejetée.
    for (let index = 0; index < 50; index += 1) {
      const request = buildTimeStampRequest(DIGEST);
      const nonceStart = request.length - 3 - 8;

      expect(request[nonceStart] & 0x80).toBe(0);
    }
  });

  it('refuse une empreinte qui n’est pas un SHA-256', () => {
    expect(() => buildTimeStampRequest('abcd')).toThrow(RangeError);
  });
});

describe('TimestampService', () => {
  const originalUrl = process.env.TSA_URL;

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.TSA_URL;
    } else {
      process.env.TSA_URL = originalUrl;
    }
  });

  it('est inactif sans TSA_URL, et le tunnel reste utilisable', async () => {
    delete process.env.TSA_URL;
    const service = new TimestampService();

    expect(service.isEnabled()).toBe(false);
    await expect(service.stamp(DIGEST)).resolves.toBeNull();
  });

  it('renvoie null plutôt que d’échouer si l’autorité est injoignable', async () => {
    process.env.TSA_URL = 'https://tsa.invalid/query';
    const service = new TimestampService();
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('ECONNREFUSED'));

    await expect(service.stamp(DIGEST)).resolves.toBeNull();

    fetchSpy.mockRestore();
  });
});
