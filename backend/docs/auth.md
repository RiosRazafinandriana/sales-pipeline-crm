# Authentification et autorisation

## Rôles

Monetiq Flow utilise trois rôles :

- `admin`
- `client`
- `commercial`

Les endpoints d'inscription sont réservés au rôle `admin`. Un premier compte
administrateur doit être créé avec `scripts/seed-admin.ts`.

## Création manuelle des utilisateurs

En l'absence d'interface d'administration pour ces routes, un client ou un
commercial peut être créé avec Postman (ou un autre client HTTP). Les exemples
ci-dessous utilisent le backend local à l'adresse `http://localhost:3000`.

### 1. Créer le premier administrateur

Depuis le dossier `backend`, fournir l'adresse e-mail et le mot de passe au
script d'initialisation :

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=mot-de-passe-admin \
  npx ts-node scripts/seed-admin.ts
```

Le rôle `admin` doit déjà exister dans la table `roles`. Le script utilise
également `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` depuis l'environnement.

### 2. Obtenir le jeton de l'administrateur

Envoyer la requête suivante :

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@example.com",
  "password": "mot-de-passe-admin"
}
```

Une connexion réussie répond avec un `access_token` et un `refresh_token` :

```json
{
  "access_token": "...",
  "refresh_token": "..."
}
```

Dans Postman, sélectionner **Authorization > Bearer Token** et utiliser
`access_token` pour les requêtes de création ci-dessous.

### 3. Créer un client

```http
POST /api/auth/register/client
Authorization: Bearer <access_token-admin>
Content-Type: application/json

{
  "email": "client@example.com",
  "password": "motdepasse123",
  "account_name": "Entreprise Exemple",
  "contact_name": "Jean Dupont"
}
```

`email`, `password` et `account_name` sont obligatoires. L'adresse doit être
valide, le mot de passe doit contenir au moins 8 caractères et
`account_name` au moins 1 caractère. `contact_name` est facultatif.

### 4. Créer un commercial

```http
POST /api/auth/register/commercial
Authorization: Bearer <access_token-admin>
Content-Type: application/json

{
  "email": "commercial@example.com",
  "password": "motdepasse123",
  "first_name": "Jeanne",
  "last_name": "Martin"
}
```

Tous les champs sont obligatoires. L'adresse doit être valide, le mot de passe
doit contenir au moins 8 caractères, et `first_name` et `last_name` au moins
1 caractère chacun.

Les deux routes répondent avec le compte créé, sans jetons de connexion :

```json
{
  "id": "uuid-du-nouvel-utilisateur",
  "email": "client@example.com",
  "role": "client"
}
```

Le nouvel utilisateur se connecte ensuite lui-même via `POST /api/auth/login`.
Les principales erreurs possibles sont :

- `400 Bad Request` : corps invalide ou champ obligatoire manquant ;
- `401 Unauthorized` : jeton absent, invalide ou expiré ;
- `403 Forbidden` : le compte authentifié n'a pas le rôle `admin` ;
- `409 Conflict` : un compte utilise déjà cette adresse e-mail.

## Authentification globale

`AuthGuard` est enregistré comme `APP_GUARD`. Toute requête exige donc un JWT
valide par défaut.

Le décorateur `@Public()` désactive explicitement cette protection pour les
routes publiques, notamment la connexion, le rafraîchissement du token et la
consultation publique d'un devis.

## Contrôle des rôles

`RolesGuard` fonctionne en mode opt-in :

- sans `@UseGuards(RolesGuard)`, seul le contrôle JWT global s'applique ;
- avec `@UseGuards(RolesGuard)` mais sans `@Roles(...)`, l'accès est refusé ;
- avec `@Roles('client')`, seul ce rôle est autorisé ;
- plusieurs rôles peuvent être admis avec `@Roles('client', 'commercial')`.

Le rôle ne remplace jamais le contrôle d'accès au projet. Après le guard, le
service doit encore vérifier que l'utilisateur possède ou rejoint le projet
ciblé via `ProjectsService.requireAccessibleProject()`.

## Règles du Kanban

Les routes Kanban sont réservées au rôle `commercial`. Pour une mutation :

- le projet associé au lead est contrôlé ;
- `idCommercial` est injecté depuis le JWT et non accepté comme identité fiable
  depuis le body ;
- le verrou de traitement empêche deux commerciaux de modifier simultanément
  la même carte ;
- la version du lead protège contre les écritures concurrentes.

L'endpoint `POST /api/commercial/kanban/leads/:leadId/quote-response` ne dépend
pas du verrou de traitement, car une réponse client externe doit toujours
pouvoir être enregistrée. Il exige toutefois un JWT commercial et vérifie
l'accès au projet ainsi que l'appartenance du devis au lead.

Une future automatisation externe ne doit pas recevoir la clé Supabase
`service_role`. Elle devra utiliser une authentification machine dédiée avec un
secret rotatif ou une signature de webhook.

## Règles des relances

- lecture et modification du plan : rôles `client` et `commercial`, avec accès
  au projet ;
- lecture, report, annulation et envoi de la file : rôle `commercial` ;
- consultation publique et refus d'un devis : routes publiques
  protégées par le token sécurisé du devis et les contrôles du parcours public.
