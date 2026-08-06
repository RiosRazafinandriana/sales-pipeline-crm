import { createHash } from 'node:crypto';

/**
 * Primitives de hachage du journal d'audit des signatures de devis.
 *
 * Ces fonctions sont pures et déterministes : leur sortie doit rester
 * reproductible dans le temps, sinon une chaîne d'audit produite aujourd'hui ne
 * pourrait plus être vérifiée demain. Toute modification est donc une rupture de
 * compatibilité, pas un simple refactor.
 */

export function sha256Hex(input: string | Buffer): string {
  return createHash('sha256').update(input).digest('hex');
}

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Payload d'un événement d'audit : sérialisable, donc hachable de façon stable. */
export type JsonObject = { [key: string]: JsonValue };

/**
 * Sérialisation JSON déterministe : clés triées à tous les niveaux.
 *
 * `JSON.stringify` conserve l'ordre d'insertion des clés, qui dépend de la façon
 * dont l'objet a été construit. Deux payloads sémantiquement identiques
 * produiraient alors deux hash différents, et la vérification échouerait sur un
 * document pourtant intact.
 */
export function canonicalJson(value: JsonValue): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }

  const entries = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);

  return `{${entries.join(',')}}`;
}

export type ChainedEventInput = {
  sequence: number;
  type: string;
  occurredAt: string;
  ip: string | null;
  userAgent: string | null;
  payload: JsonObject;
  previousHash: string;
};

/**
 * Les champs sont préfixés par leur longueur avant concaténation.
 *
 * Un simple séparateur ne suffirait pas : un user-agent contenant le séparateur
 * permettrait de forger deux événements distincts partageant le même hash.
 */
function lengthPrefixed(parts: readonly string[]): string {
  return parts.map((part) => `${part.length}:${part}`).join('');
}

/**
 * Ramène un horodatage à une forme unique, quelle que soit son écriture.
 *
 * L'événement est haché avant insertion avec la sortie de `toISOString()`, qui
 * se termine par `Z`, puis relu depuis une colonne `TIMESTAMPTZ` que PostgreSQL
 * restitue en `+00:00`. Le même instant produisait donc deux empreintes
 * différentes, et toute vérification de chaîne échouait dès le premier maillon.
 *
 * Normaliser des deux côtés est la seule façon de rendre la chaîne vérifiable
 * après un aller-retour en base. Les empreintes déjà calculées restent valides,
 * puisque la forme canonique retenue est celle qui a servi à les produire.
 */
function normalizeInstant(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Horodatage d'événement illisible : ${value}`);
  }

  return date.toISOString();
}

export function chainEventHash(event: ChainedEventInput): string {
  return sha256Hex(
    lengthPrefixed([
      String(event.sequence),
      event.type,
      normalizeInstant(event.occurredAt),
      event.ip ?? '',
      event.userAgent ?? '',
      canonicalJson(event.payload),
      event.previousHash,
    ]),
  );
}

/** Ancre du premier maillon : une chaîne vide n'aurait pas de longueur fixe. */
export const GENESIS_HASH = '0'.repeat(64);
