export function resolvePublicQuoteShareUrl(
  publicUrl: string | undefined,
): string | undefined {
  if (!publicUrl) return undefined;

  try {
    return new URL(publicUrl, window.location.origin).toString();
  } catch {
    return undefined;
  }
}
