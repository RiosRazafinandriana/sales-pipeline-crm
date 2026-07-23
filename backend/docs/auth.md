- endpoints /register accessibles uniquement via le rôle admin
- ne pas oublier de seeder un compte admin via scripts/seed-admin.ts
- trois rôles : admin, client, commercial

# Logique :
1. Authentification globale (AuthGuard)
Enregistré en tant que APP_GUARD, il intercepte toutes les requêtes de l'application par défaut.
- Comportement standard : Un access_token valide (JWT) est obligatoire pour accéder aux endpoints.
- Exception : Le décorateur @Public() désactive l'authentification globale sur les routes ciblées (ex: login, register, refresh).
2. Autorisation par rôles (RolesGuard)
Ce guard fonctionne en mode opt-in ; il doit être déclaré explicitement au niveau des contrôleurs ou des routes.
- Sans @UseGuards(RolesGuard) : Aucun contrôle de rôle n'est effectué. Tout utilisateur authentifié a accès à la route.
- Avec @UseGuards(RolesGuard) seul (Fail-safe) : Si le décorateur @Roles(...) est omis, le guard bloque l'accès par défaut (erreur 403 Forbidden) pour éviter toute faille.
- Avec @UseGuards(RolesGuard) + @Roles('client') : L'accès est restreint de manière stricte aux utilisateurs possédant le rôle spécifié dans leur token.