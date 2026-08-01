# Dette technique

Relevé au 1er août 2026, à partir d'un scan du module `devis` puis d'une revue des 13 controllers du backend.

Ce fichier note ce qui est **connu et non corrigé**. Une ligne qui disparaît d'ici doit avoir été traitée dans le code, pas oubliée.

---

## 1. Contrôle d'accès aux projets

### Le pattern attendu

`ProjectsService.requireAccessibleProject(userId, projectId)` lève une `ForbiddenException` si l'utilisateur n'est ni propriétaire du projet (`projects.account_id`) ni commercial affecté (`commercial_projects`). Il couvre les deux rôles : inutile d'écrire une variante par portail.

Il s'appelle **dans le service**, en entrée de méthode, avant toute lecture. C'est ce que font `commercial-quotes`, `quote-template`, et depuis ce jour `devis/pipeline` et `kpi`.

Tout `projectId` qui arrive par la query ou l'URL est une donnée utilisateur : sans ce contrôle, changer l'UUID dans la requête suffit à lire les données d'un autre tenant.

### Ce qui reste à corriger

| Endpoint | Rôle | Problème |
|---|---|---|
| `GET /api/client/qualifiedleads/dashboard` | `client` | `query.projectId` transmis au service sans vérification |
| `GET /api/commercial/kanban/leads` | `commercial` | `query.projectId` transmis au service sans vérification |
| `PATCH /api/commercial/kanban/lead/:column/:tag_transition` | `commercial` | travaille par `leadId`, ne remonte jamais au projet |
| `PATCH /api/commercial/kanban/leads/:idLead/priority` | `commercial` | idem |
| `GET /api/interactions/commentaires/:leadId` | `commercial` | idem |

Pour les endpoints qui n'ont qu'un `leadId`, le lead doit d'abord être résolu pour obtenir son `project_id`, puis vérifié — c'est ce que fait `CommercialQuotesService.createForLead`.

### Plus grave : aucun filtre projet

Ces deux routes ne prennent pas de `projectId` du tout et ne filtrent rien. Le repository fait un `select('*')` sur `qualified_leads` sans `where` : n'importe quel client authentifié récupère les leads de **tous** les tenants, sans avoir à deviner un UUID.

- `GET /api/client/qualifiedleads`
- `GET /api/client/qualifiedleads/new/count`

Aucune des deux ne semble consommée par le front (seul `/dashboard` l'est). Si c'est bien du code mort, les supprimer vaut mieux que les corriger.

`GET /api/utilisateurs/count` est dans une zone grise : `getComCount()` ne prend aucun paramètre, le compteur de commerciaux est donc global. À trancher — voulu ou non.

### Plus grave : aucun contrôle de rôle

`src/automation/automation-logs.controller.ts` n'a **ni `@UseGuards(RolesGuard)` ni `@Roles()`**. Seul l'`AuthGuard` global s'applique, donc tout utilisateur authentifié y accède, client comme commercial.

- `GET /api/automation-metrics` et `/summary` : `projectId` y est *optionnel*, l'omettre renvoie les métriques tous projets confondus.
- `POST /api/automation-metrics/sync` : déclenche une synchronisation Make sans aucun contrôle de rôle.

À noter : le `RolesGuard` bloque par défaut quand aucun rôle n'est déclaré — mais seulement s'il est branché. Ici il ne l'est pas, donc la protection ne joue pas.

---

## 2. Module devis

### Le client ne peut pas télécharger son devis

`GET /api/commercial/quotes/:quoteId/document` est sous `@Roles('commercial')`, alors que `devis.pdf_url` pointe vers cette route. Un client à qui on donne l'URL prend un 403.

### Typage Supabase contourné

Le pattern `const rawResult: unknown = await this.supabase…` puis cast en `QueryResult<T>` est répété dans tous les repositories du module. Les types de retour ne sont donc garantis par rien : une colonne renommée en base ne casse pas la compilation. Contournement d'une limite du client Supabase, à revoir si les types générés sont un jour adoptés.

---

## 3. Tests

Le module `devis` a deux specs : `commercial-quotes.service` (cas nominal + refus hors colonne) et `quote-document.service` (génération PDF). Non couverts :

- `devis/pipeline` et `kpi` — y compris le contrôle d'accès ajouté ce jour, dont le cas « projet inaccessible → 403 » mérite un test dans chacun des deux services
- `quote-template` (service et repository)
- tous les repositories

---

## 4. Lint

`npx eslint src/devis/pipeline src/kpi` remonte 7 erreurs préexistantes, sans rapport avec les modifications récentes :

- `no-unsafe-assignment` dans `devis/pipeline/devis.repository.ts` et `no-unnecessary-type-assertion` dans `kpi/kpi.repository.ts` — liés au contournement de typage décrit plus haut
- 3 erreurs `prettier/prettier` de pure mise en forme, corrigeables par `--fix`

Le lint n'est visiblement pas bloquant en CI. Tant qu'il reste rouge, il ne sert à rien : soit on nettoie et on le rend bloquant, soit on assume qu'il est décoratif.
