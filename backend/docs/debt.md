# Dette technique

Relevé au 7 août 2026, à partir d'un scan des controllers du backend et des chemins métier associés.

Ce fichier note ce qui est **connu et non corrigé**. Une ligne qui disparaît d'ici doit avoir été traitée dans le code, pas oubliée.

---

## 1. Contrôle d'accès aux projets

### Le pattern attendu

`ProjectsService.requireAccessibleProject(userId, projectId)` lève une `ForbiddenException` si le projet est inactif ou si l'utilisateur n'en est ni propriétaire (`projects.account_id`) ni commercial affecté (`commercial_projects`). Il couvre les deux rôles : inutile d'écrire une variante par portail.

Il s'appelle **dans le service**, avant toute lecture métier. Quand la route ne fournit qu'un `leadId` ou un `quoteId`, une première lecture minimale doit résoudre le `project_id`, puis le contrôle doit précéder la récupération du reste des données. C'est notamment ce que font `quote-template`, `devis/pipeline`, `kpi`, `automations`, l'historique complet des interactions et `project-services`.

`commercial-quotes` effectue bien le contrôle avant de répondre ou d'écrire, mais plusieurs de ses méthodes chargent déjà les métadonnées et le chemin du document, le token public ou les données du client avec le `quoteId` fourni. Ces requêtes initiales devraient être limitées au seul rattachement projet, puis les données métier chargées après autorisation.

Tout `projectId`, `leadId` ou `quoteId` qui arrive par la query, l'URL ou le body est une donnée utilisateur. Sans ce contrôle, modifier un UUID suffit à lire ou modifier les données d'un autre tenant.

### Ce qui reste à corriger

| Endpoint | Rôle | Problème |
|---|---|---|
| `GET /api/client/qualifiedleads/dashboard` | `client` | `query.projectId` transmis au service sans vérification |
| `GET /api/commercial/interactions/commentaires/:leadId` | `commercial` | lit les commentaires sans résoudre le projet du lead |
| `POST /api/commercial/interactions` | `commercial` | insère sur le `qualifiedLeadId` fourni sans résoudre son projet |

Le même service d'insertion est aussi utilisé pour tracer un message après `POST /api/commercial/mail/send` : l'envoi du mail est bien attribué à l'utilisateur authentifié, mais le rattachement de l'interaction au lead reste sans contrôle tenant.

### Aucun contrôle de rôle sur les métriques historiques

`src/automation/automation-logs.controller.ts` n'a **ni `@UseGuards(RolesGuard)` ni `@Roles()`**. Seul l'`AuthGuard` global s'applique, donc tout utilisateur authentifié y accède, client comme commercial.

- `GET /api/automation-metrics` et `/summary` : `projectId` est optionnel ; l'omettre renvoie les métriques tous projets confondus. Même présent, il n'est pas contrôlé avec `requireAccessibleProject`.
- `POST /api/automation-metrics/sync` : déclenche une synchronisation Make sans aucun contrôle de rôle.

Le `RolesGuard` bloque par défaut quand aucun rôle n'est déclaré, mais seulement s'il est branché. Ici il ne l'est pas, donc cette protection ne joue pas.

---

## 2. Intégrité des transitions kanban

### Appels internes du moteur de transition

Le chemin HTTP Kanban vérifie maintenant l'accès projet, remplace
`idCommercial` par l'identité du JWT, compare la colonne source au statut
stocké et transmet la version à la RPC. La RPC verrouille la ligne et refuse
une version obsolète ou le verrou actif d'un autre commercial.

`KanbanTransitionService.execute()` peut toutefois être appelé directement par
un autre module backend. Dans ce cas, l'appelant devient responsable du contexte
de confiance : utilisateur autorisé ou automatisation système légitime. Cette
API interne ne doit pas être exposée directement par un nouveau contrôleur sans
contrôle d'accès.

### Authentification des réponses provenant d'automatisations

`POST /api/commercial/kanban/leads/:leadId/quote-response` permet de signaler
une réponse reçue par e-mail, mais exige actuellement un JWT de rôle
`commercial`. C'est adapté à un appel depuis l'application. Une intégration
Make, webhook Gmail ou service tiers nécessitera une authentification machine
dédiée, avec secret rotatif, signature, limitation de débit et journalisation.

Ne pas réutiliser une clé `service_role` dans un scénario externe. Le futur
endpoint machine devra conserver les contrôles d'appartenance devis/lead et
l'idempotence déjà présents dans l'orchestrateur.

### Mise à jour de priorité incohérente

`KanbanService.setLeadPriority()` ne retourne pas le lead mis à jour, donc le contrôleur renvoie `data: undefined`. En outre, le repository transforme l'absence de ligne remontée par `.single()` en erreur 500 avant que le `NotFoundException` du service puisse s'appliquer.

---

## 3. Module devis

### Synchronisation du parcours public

Le refus et la signature publics appellent désormais l'orchestration Kanban,
créent une interaction `reponse_devis` et déplacent le lead vers `a_repondu`.
La décision documentaire reste volontairement prioritaire : si la transition
Kanban échoue après une signature ou un refus valide, l'erreur est journalisée
mais la décision publique n'est pas annulée. Il manque encore une outbox ou un
job de reprise pour garantir la convergence ultérieure sans intervention.

La sémantique des statuts est également contradictoire :

- l'acceptation publique met le devis à `signé` et renseigne `signed_at` ;
- `a_repondu → acquis` met le devis à `payé`, sans horodatage de paiement ;
- les KPI « devis acceptés » ne comptent que les devis `signé`.

Il faut choisir et documenter la source de vérité : accord commercial (`signé`), encaissement (`payé`) et déplacement du lead ne doivent pas être confondus. En l'état, passer un devis signé à `payé` le fait disparaître du compteur des devis acceptés.

Le service public traite explicitement les devis déjà `signé` ou `refusé`, mais
la cohérence avec le statut `payé` et les décisions publiques concurrentes doit
encore être verrouillée par une précondition atomique en base.

`devis_a_envoyer → devis_envoyé` renseigne maintenant `sent_at` à la première
émission sans écraser cette date lors d'un renvoi.

### Création du devis non atomique

La création enchaîne l'upload du PDF, l'insertion de la ligne `devis`, puis l'ajout des informations d'accès public. Si cette dernière étape échoue, le `catch` supprime le PDF mais pas la ligne déjà insérée. Le brouillon orphelin peut ensuite bloquer une nouvelle création à cause de l'index unique des brouillons générés par lead.

Ce flux doit être rendu atomique ou disposer d'un rollback complet de la ligne et du document.

### Typage Supabase contourné

Les repositories `commercial-quotes` et `quote-template` utilisent encore le pattern `const rawResult: unknown = await this.supabase…` puis un cast en `QueryResult<T>`. Le pipeline et les KPI s'appuient sur l'inférence non générée du client, ce qui laisse également remonter des `any` et des assertions inutiles.

Les types de retour ne sont donc garantis par aucun schéma généré : une colonne renommée en base peut ne pas casser la compilation. À revoir en adoptant les types Supabase générés.

---

## 4. Tests

Le module `devis` couvre désormais par des specs ciblées le refus public, la
signature et leur synchronisation Kanban. Le module Kanban couvre les services
`devis_envoyé`, `a_relancer` et l'orchestrateur idempotent de réponse au devis.

Non couverts :

- `devis/pipeline` et `kpi`, y compris le refus d'un projet inaccessible ;
- `quote-template` et ses assets ;
- le téléchargement public et les preuves complètes de consultation ;
- le chiffrement et le déchiffrement du token public ;
- tous les repositories du module ;
- les branches de rollback de la création de devis.

Il manque encore les autres services de colonne, les accès inter-tenant de
bout en bout, les repositories et les scénarios de concurrence contre une base
Postgres réelle.

---

## 5. Lint et validation statique

`npx eslint src/devis/pipeline src/kpi` remonte toujours 7 erreurs :

- 2 `no-unsafe-assignment` dans `devis/pipeline/devis.repository.ts` ;
- 1 `no-unnecessary-type-assertion` dans `kpi/kpi.repository.ts` ;
- 4 erreurs `prettier/prettier`.

Le lint complet en lecture seule (`eslint "{src,apps,libs,test}/**/*.ts"`, sans `--fix`) remonte 537 problèmes : 535 erreurs et 2 avertissements. Il inclut une erreur de configuration parce que `test/app.e2e-spec.ts` n'est pas inclus dans le projet TypeScript utilisé par ESLint.

Le script `npm run lint` applique directement `--fix`, et aucune configuration CI n'est versionnée dans le dépôt. Tant que le lint reste massivement rouge et qu'aucune vérification non destructive ne bloque les régressions, il ne joue pas son rôle de garde-fou.

---

## 6. Automatisations

Le cron horaire appelle `syncMakeLogs(2)`, mais le paramètre `lookbackHours` n'est plus utilisé : chaque synchronisation recharge deux mois de logs pour chaque scénario actif. Outre l'erreur `no-unused-vars`, ce comportement augmente inutilement le volume d'appels Make et de données retraitées.

La migration `20260805_automation_day_indexes.sql` indique que l'index simple sur `scenario_id` devient redondant après la création de l'index composite, mais reporte explicitement sa suppression. La migration et `database/schema.sql` sont alignés en conservant encore les deux. Il reste à décider si le coût d'écriture justifie de supprimer l'index simple, puis à appliquer cette décision dans une nouvelle migration et dans le schéma canonique.
