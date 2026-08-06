/**
 * Hôtes qui ne survivront pas à la durée de vie d'un dossier de preuve : une
 * machine de développement, un réseau privé, ou un tunnel de démonstration dont
 * l'adresse est réattribuée à chaque session.
 */
const EPHEMERAL_HOST_PATTERNS: readonly RegExp[] = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  // Plages privées RFC 1918.
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  // Services de tunnel courants.
  /\.devtunnels\.ms$/i,
  /\.ngrok(-free)?\.(io|app|dev)$/i,
  /\.trycloudflare\.com$/i,
  /\.loca\.lt$/i,
];

/**
 * Une adresse est jugée durable si elle est absolue et si son hôte a vocation à
 * rester joignable dans plusieurs années, durée de vie utile d'une preuve.
 */
export function isDurablePublicUrl(value: string): boolean {
  if (!value) return false;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;

  return !EPHEMERAL_HOST_PATTERNS.some((pattern) => pattern.test(url.hostname));
}
