import type { Session } from "@supabase/supabase-js";
import type { UserSession } from "./AuthContext";

export type DecodedJWT = {
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
  [claim: string]: unknown;
};

/**
 * Decode le JWT pour extraire les donnees sans verifier la signature cote client.
 * La verification d'autorisation doit rester cote Supabase/RLS/backend.
 */
export function decodeJWT(token: string): DecodedJWT {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) {
      throw new Error("JWT invalide");
    }

    const normalizedPayload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const paddedPayload = normalizedPayload.padEnd(
      normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
      "=",
    );

    return JSON.parse(atob(paddedPayload)) as DecodedJWT;
  } catch (err) {
    console.error("Erreur lors du decodage du JWT:", err);
    return {};
  }
}

function extractRoleFromMetadata(
  metadata?: Record<string, unknown> | null,
): string | undefined {
  return typeof metadata?.role === "string" ? metadata.role : undefined;
}

function extractRoleDetailsFromSession(session: Session): {
  decodedJWT: DecodedJWT | null;
  role?: string;
  source?: "jwt" | "metadata";
} {
  const decodedJWT = session.access_token
    ? decodeJWT(session.access_token)
    : null;

  const jwtRole =
    extractRoleFromMetadata(decodedJWT?.app_metadata) ||
    extractRoleFromMetadata(decodedJWT?.user_metadata);

  if (jwtRole) {
    return { decodedJWT, role: jwtRole, source: "jwt" };
  }

  const metadataRole =
    extractRoleFromMetadata(session.user.app_metadata) ||
    extractRoleFromMetadata(session.user.user_metadata);

  return {
    decodedJWT,
    role: metadataRole,
    source: metadataRole ? "metadata" : undefined,
  };
}

export function extractRoleFromSession(session: Session): string | undefined {
  return extractRoleDetailsFromSession(session).role;
}

/**
 * Extrait les informations de session de l'utilisateur a partir du token JWT
 * et des metadonnees Supabase.
 */
export function extractUserSession(session: Session | null): UserSession | null {
  if (!session?.user) return null;

  const user = session.user;
  const { decodedJWT, role, source } = extractRoleDetailsFromSession(session);

  if (role && source === "jwt") {
    console.debug(`[Auth] Role extrait du JWT: ${role}`);
  }

  if (!role || role === "authenticated") {
    console.warn(
      `[Auth] Utilisateur ${user.email} n'a pas de role valide defini`,
      {
        role,
        app_metadata: user.app_metadata,
        user_metadata: user.user_metadata,
        decoded_jwt: decodedJWT,
      },
    );
    return null;
  }

  const provider =
    typeof user.app_metadata?.provider === "string"
      ? user.app_metadata.provider
      : "unknown";

  return {
    userId: user.id,
    email: user.email || "",
    role,
    provider,
    isVerified: user.email_confirmed_at ? true : false,
    metadata: {
      email_verified: user.user_metadata?.email_verified ?? false,
      phone_verified: user.phone ? true : false,
      last_sign_in: user.last_sign_in_at,
      created_at: user.created_at,
      updated_at: user.updated_at,
      ...user.user_metadata,
    },
  };
}
