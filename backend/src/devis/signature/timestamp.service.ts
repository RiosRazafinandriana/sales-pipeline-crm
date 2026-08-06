import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';

export interface TimestampToken {
  token: string;
  authority: string;
  generatedAt: Date;
}

/**
 * Horodatage par une autorité de temps tierce (RFC 3161).
 *
 * C'est la seule brique du dossier de preuve que nous ne produisons pas
 * nous-mêmes. Elle répond à l'objection la plus sérieuse contre une solution
 * de signature internalisée : nous sommes juge et partie, et nos journaux sont
 * dans notre propre base. Un jeton émis par une autorité externe atteste qu'un
 * dossier existait bien à une seconde donnée, sans que cette autorité ait accès
 * au document, puisqu'elle ne reçoit qu'une empreinte.
 *
 * Sans `TSA_URL`, le service est inactif et le reste du tunnel fonctionne.
 */
@Injectable()
export class TimestampService {
  private readonly logger = new Logger(TimestampService.name);

  isEnabled(): boolean {
    return Boolean(process.env.TSA_URL);
  }

  /**
   * Renvoie `null` plutôt que de lever : une autorité de temps indisponible ne
   * doit pas empêcher une signature d'aboutir. L'absence de jeton est
   * journalisée dans la chaîne d'audit, donc visible dans le dossier.
   */
  async stamp(sha256Hex: string): Promise<TimestampToken | null> {
    const url = process.env.TSA_URL;
    if (!url) return null;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/timestamp-query' },
        body: new Uint8Array(buildTimeStampRequest(sha256Hex)),
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        this.logger.warn(
          `Autorité d'horodatage ${url} a répondu ${response.status}`,
        );
        return null;
      }

      const token = Buffer.from(await response.arrayBuffer());

      return {
        token: token.toString('base64'),
        authority: process.env.TSA_AUTHORITY_NAME ?? url,
        generatedAt: new Date(),
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Horodatage qualifié indisponible: ${reason}`);
      return null;
    }
  }
}

/** Encodage DER minimal, suffisant pour les quelques structures d'une requête. */
function derLength(length: number): Buffer {
  if (length < 0x80) return Buffer.from([length]);

  const bytes: number[] = [];
  let remaining = length;
  while (remaining > 0) {
    bytes.unshift(remaining & 0xff);
    remaining >>= 8;
  }

  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derElement(tag: number, content: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from([tag]),
    derLength(content.length),
    content,
  ]);
}

const TAG_INTEGER = 0x02;
const TAG_OCTET_STRING = 0x04;
const TAG_NULL = 0x05;
const TAG_OID = 0x06;
const TAG_BOOLEAN = 0x01;
const TAG_SEQUENCE = 0x30;

/** OID 2.16.840.1.101.3.4.2.1 : SHA-256. */
const SHA256_OID = Buffer.from([
  0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x02, 0x01,
]);

/**
 * Construit un `TimeStampReq` (RFC 3161, §2.4.1).
 *
 * La structure est assez petite pour être encodée à la main : ajouter une
 * dépendance ASN.1 complète pour une quarantaine d'octets serait disproportionné.
 *
 *   TimeStampReq ::= SEQUENCE {
 *     version        INTEGER { v1(1) },
 *     messageImprint MessageImprint,
 *     nonce          INTEGER  OPTIONAL,
 *     certReq        BOOLEAN  DEFAULT FALSE }
 */
export function buildTimeStampRequest(sha256Hex: string): Buffer {
  const digest = Buffer.from(sha256Hex, 'hex');
  if (digest.length !== 32) {
    throw new RangeError("L'empreinte à horodater doit être un SHA-256.");
  }

  const algorithm = Buffer.concat([
    derElement(TAG_OID, SHA256_OID),
    derElement(TAG_NULL, Buffer.alloc(0)),
  ]);

  const messageImprint = derElement(
    TAG_SEQUENCE,
    Buffer.concat([
      derElement(TAG_SEQUENCE, algorithm),
      derElement(TAG_OCTET_STRING, digest),
    ]),
  );

  // Le nonce lie la réponse à cette requête précise et interdit le rejeu d'un
  // jeton déjà obtenu. Le premier octet est masqué pour rester positif : un
  // INTEGER DER dont le bit de poids fort est à 1 serait lu comme négatif.
  const nonce = randomBytes(8);
  nonce[0] &= 0x7f;

  return derElement(
    TAG_SEQUENCE,
    Buffer.concat([
      derElement(TAG_INTEGER, Buffer.from([0x01])),
      messageImprint,
      derElement(TAG_INTEGER, nonce),
      // certReq à true : la réponse embarque le certificat de l'autorité, sans
      // lequel le jeton ne serait pas vérifiable par un tiers.
      derElement(TAG_BOOLEAN, Buffer.from([0xff])),
    ]),
  );
}
