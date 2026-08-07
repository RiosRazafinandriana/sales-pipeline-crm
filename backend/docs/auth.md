# Authentification et autorisation

## Rôles

Monetiq Flow utilise trois rôles :

- `admin`
- `client`
- `commercial`

Les endpoints d'inscription sont réservés au rôle `admin`. Un premier compte
administrateur doit être créé avec `scripts/seed-admin.ts`.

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
- consultation publique, signature et refus d'un devis : routes publiques
  protégées par le token sécurisé du devis et les contrôles du parcours public.
