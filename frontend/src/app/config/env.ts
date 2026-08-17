function getOptionalExternalUrl(value: string | undefined): string | undefined {
  const candidate = value?.trim();

  if (!candidate) return undefined;

  try {
    const url = new URL(candidate);
    const isAllowedProtocol =
      url.protocol === "https:" ||
      (import.meta.env.DEV && url.protocol === "http:");

    if (isAllowedProtocol) return url.toString();
  } catch {
    // Une configuration de support invalide ne doit pas bloquer l'application.
  }

  if (import.meta.env.DEV) {
    console.warn(
      "VITE_SUPPORT_URL doit être une URL HTTPS absolue (HTTP est accepté en développement).",
    );
  }

  return undefined;
}

export const env = {
  apiUrl: import.meta.env.VITE_API_URL || "http://localhost:3000",
  supportUrl: getOptionalExternalUrl(import.meta.env.VITE_SUPPORT_URL),
};
