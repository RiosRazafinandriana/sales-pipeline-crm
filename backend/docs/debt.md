# Dette technique

Relevé au 5 août 2026, à partir d'un scan des 17 controllers du backend et des chemins métier associés.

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
| `GET /api/commercial/kanban/leads` | `commercial` | `query.projectId` transmis au service sans vérification |
| `PATCH /api/commercial/kanban/lead/:column/:tag_transition` | `commercial` | travaille par `leadId`, ne remonte jamais au projet |
| `PATCH /api/commercial/kanban/leads/:idLead/priority` | `commercial` | idem |
| `GET /api/commercial/interactions/commentaires/:leadId` | `commercial` | lit les commentaires sans résoudre le projet du lead |
| `POST /api/commercial/interactions` | `commercial` | insère sur le `qualifiedLeadId` fourni sans résoudre son projet |

Le même service d'insertion est aussi utilisé pour tracer un message après `POST /api/commercial/mail/send` : l'envoi du mail est bien attribué à l'utilisateur authentifié, mais le rattachement de l'interaction au lead reste sans contrôle tenant.

### Aucun filtre projet

Ces deux routes ne prennent pas de `projectId`. La première retourne les lignes de `qualified_leads` sans aucun filtre ; la seconde applique seulement une fenêtre temporelle de 72 heures et retourne un compteur global. N'importe quel client authentifié peut donc lire les leads de **tous** les tenants ou leur volume récent, sans avoir à deviner un UUID.

- `GET /api/client/qualifiedleads`
- `GET /api/client/qualifiedleads/new/count`

Si ces routes restent nécessaires, elles doivent recevoir un projet et appliquer le contrôle commun. Sinon, leur suppression est préférable à la conservation d'endpoints globaux.

`GET /api/utilisateurs/count` cumule deux problèmes : son compteur de commerciaux est global et son repository interroge `utilisateurs`, table absente du schéma versionné qui utilise `users` et `commercial_accounts`. Sauf dépendance à une vue legacy non versionnée, la route est cassée ; il faut la migrer ou la supprimer.

### Aucun contrôle de rôle sur les métriques historiques

`src/automation/automation-logs.controller.ts` n'a **ni `@UseGuards(RolesGuard)` ni `@Roles()`**. Seul l'`AuthGuard` global s'applique, donc tout utilisateur authentifié y accède, client comme commercial.

- `GET /api/automation-metrics` et `/summary` : `projectId` est optionnel ; l'omettre renvoie les métriques tous projets confondus. Même présent, il n'est pas contrôlé avec `requireAccessibleProject`.
- `POST /api/automation-metrics/sync` : déclenche une synchronisation Make sans aucun contrôle de rôle.

Le `RolesGuard` bloque par défaut quand aucun rôle n'est déclaré, mais seulement s'il est branché. Ici il ne l'est pas, donc cette protection ne joue pas.

---

## 2. Intégrité des transitions kanban

### La colonne source n'est pas vérifiée

Le paramètre `:column` choisit uniquement le service à appeler. Ni le service ni `kanban_apply_transition` ne comparent cette colonne au `qualified_leads.lead_status` réellement stocké. La fonction SQL exécute un `UPDATE ... WHERE id = p_lead_id` sans condition sur le statut source.

Un appelant peut donc choisir une autre colonne de départ dans l'URL et appliquer une transition qui ne correspond pas à l'état réel du lead. La même absence de précondition rend les rejeux et les transitions concurrentes possibles. Le statut source attendu doit participer à l'écriture atomique, avec échec si aucune ligne ne correspond.

### L'identité de l'auteur vient du payload

Les DTO de transition acceptent `idCommercial` depuis le payload — généralement comme champ obligatoire — puis les handlers l'écrivent tel quel dans les interactions. Cette valeur doit venir de l'utilisateur authentifié, pas du body. Dans la transition `devis_envoyé → a_repondu`, l'identifiant est optionnel et son omission produit une interaction attribuée au système.

Le contrôleur Kanban doit transmettre `CurrentUser` au service ; le payload ne doit contenir que les données métier que le commercial saisit réellement.

### Existence du lead vérifiée indirectement

La fonction SQL ne vérifie pas explicitement qu'un lead a été mis à jour. Aujourd'hui, l'insertion d'au moins une interaction déclenche une violation de clé étrangère si le lead n'existe pas, mais le contrat TypeScript autorise un tableau vide. Cet invariant doit être rendu explicite dans la fonction ou dans son type d'entrée.

### Mise à jour de priorité incohérente

`KanbanService.setLeadPriority()` ne retourne pas le lead mis à jour, donc le contrôleur renvoie `data: undefined`. En outre, le repository transforme l'absence de ligne remontée par `.single()` en erreur 500 avant que le `NotFoundException` du service puisse s'appliquer.

---

## 3. Module devis

### États du devis et du lead désynchronisés

Le parcours public d'acceptation ou de refus écrit directement `devis.devis_status`, mais ne déplace pas le lead et ne crée pas d'interaction `reponse_devis`. Un devis peut donc être `signé` ou `refusé` tandis que le lead reste dans `devis_envoyé`, sans événement d'audit associé.

La sémantique des statuts est également contradictoire :

- l'acceptation publique met le devis à `signé` et renseigne `signed_at` ;
- `a_repondu → acquis` met le devis à `payé`, sans horodatage de paiement ;
- les KPI « devis acceptés » ne comptent que les devis `signé`.

Il faut choisir et documenter la source de vérité : accord commercial (`signé`), encaissement (`payé`) et déplacement du lead ne doivent pas être confondus. En l'état, passer un devis signé à `payé` le fait disparaître du compteur des devis acceptés.

Le service public traite explicitement les devis déjà `signé` ou `refusé`, mais ne protège pas le statut `payé`. Surtout, les `UPDATE` du repository ne portent aucune précondition atomique sur le statut lu. Deux décisions concurrentes peuvent donc être en « dernier écrit gagnant », et un devis `payé` peut être réécrit en `signé` ou `refusé`.

Enfin, `devis_a_envoyer → devis_envoyé` met à jour `devis_status`, mais ne renseigne jamais `sent_at`.

### Création du devis non atomique

La création enchaîne l'upload du PDF, l'insertion de la ligne `devis`, puis l'ajout des informations d'accès public. Si cette dernière étape échoue, le `catch` supprime le PDF mais pas la ligne déjà insérée. Le brouillon orphelin peut ensuite bloquer une nouvelle création à cause de l'index unique des brouillons générés par lead.

Ce flux doit être rendu atomique ou disposer d'un rollback complet de la ligne et du document.

### Schéma et migrations du parcours public

Le repository sélectionne et écrit `devis.rejected_at` et `devis.rejection_reason`, mais ces colonnes sont absentes du `CREATE TABLE` et de l'`ALTER TABLE` de `database/schema.sql`. Elles ne figurent que dans `src/devis/public/quote-public.sql`, hors du dossier de migrations.

La signature à cinq paramètres de `kanban_apply_transition` n'a pas non plus de migration versionnée. Selon la manière dont une base est créée ou mise à jour, le parcours public ou la RPC Kanban peuvent donc ne pas correspondre au code déployé.

Tout changement de schéma doit être présent à la fois dans le schéma canonique et dans une migration idempotente destinée aux bases existantes.

### Typage Supabase contourné

Les repositories `commercial-quotes` et `quote-template` utilisent encore le pattern `const rawResult: unknown = await this.supabase…` puis un cast en `QueryResult<T>`. Le pipeline et les KPI s'appuient sur l'inférence non générée du client, ce qui laisse également remonter des `any` et des assertions inutiles.

Les types de retour ne sont donc garantis par aucun schéma généré : une colonne renommée en base peut ne pas casser la compilation. À revoir en adoptant les types Supabase générés.

---

## 4. Tests

Le module `devis` conserve deux specs :

- `commercial-quotes.service` contient quatre cas, mais deux échouent actuellement parce que ses mocks n'exposent pas les nouvelles dépendances du flux de création, notamment `getDocumentAssets()` et `updatePublicAccess()` ;
- `quote-document.service` couvre la génération PDF.

Non couverts :

- `devis/pipeline` et `kpi`, y compris le refus d'un projet inaccessible ;
- `quote-template` et ses assets ;
- le parcours public de consultation, téléchargement, acceptation et refus ;
- le chiffrement et le déchiffrement du token public ;
- tous les repositories du module ;
- les branches de rollback de la création de devis.

Le module Kanban possède désormais une spec pour `AReponduColumnService`. Elle couvre deux transitions de refus, mais pas `a_repondu → acquis`, et aucune autre colonne n'a de test. Il manque en priorité les cas d'accès inter-tenant, de colonne source incorrecte et de concurrence.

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
