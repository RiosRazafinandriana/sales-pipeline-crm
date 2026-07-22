// Contenu signé dans les tokens (access & refresh).
// sub = users.id (UUID). Le rôle n'est PAS embarqué : il est relu en DB par le
// RolesGuard pour une révocation immédiate (désactivation / changement de rôle).
export interface JwtPayload {
  sub: string;
  email: string;
}

// Forme de request.user après passage de l'AuthGuard.
export interface AuthenticatedUser {
  id: string;
  email: string;
  // Ajouté par RolesGuard après vérification du rôle en base.
  role?: string;
}
