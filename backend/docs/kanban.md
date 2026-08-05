# Module kanban

Le module kanban est le **seul endroit du backend qui écrit `qualified_leads.lead_status`**. Toute écriture applicative de ce champ passe par un handler de transition explicite. La précondition sur la colonne source réellement stockée n'est toutefois pas encore imposée, comme détaillé plus bas. Aucune autre couche ne dérive ni ne modifie ce champ.

État vérifié au 5 août 2026. Les limites connues de sécurité et de cohérence sont détaillées dans `debt.md`.

---

## 1. Vocabulaire

`src/domain/` est la **source de vérité unique** du vocabulaire métier de tout le backend. Le kanban n'en est qu'un consommateur parmi d'autres — il n'en est pas le propriétaire.

```ts
import { Column, Transition, InteractionsType } from 'src/domain';
```

Toujours importer depuis `src/domain`, jamais depuis le fichier interne : le découpage de `domain.constants.ts` peut évoluer sans casser un seul import.

| Enum | Colonne SQL | Rôle |
|---|---|---|
| `Column` | `qualified_leads.lead_status` | les 9 colonnes du board |
| `Transition` | — | les 14 déplacements autorisés, `"<départ> - <arrivée>"` |
| `InteractionsType` | `interactions.type` | appel, rappel, commentaire, rdv, changement_statut, message, reponse_devis |
| `InteractionActorType` | `interactions.auteur_type` | commercial, système |
| `appelState` | `interactions.statut_communication` | issue d'un appel |
| `StatutMessage` | `interactions.statut_communication` | statut d'un message sortant |
| `Canal` | `interactions.canal` | gmail, whatsapp, sms |
| `StatutDevis` | `devis.devis_status` | brouillon, envoyé, a_relancer, signé, refusé, payé |

`statut_communication` est une colonne partagée : la valeur attendue dépend du type de l'interaction (`appelState` pour un appel, `StatutMessage` pour un message).

**Attention au faux ami** — `StatutDevis.A_RELANCER` et `Column.A_RELANCER` valent tous deux `'a_relancer'` mais ne désignent pas le même objet : l'un est un statut de devis, l'autre une colonne du board. Les deux enums vivant désormais dans le même fichier, la confusion est plus facile qu'avant : vérifier lequel on importe.

### Pourquoi un dossier à part

Ce vocabulaire vivait auparavant dans `src/kanban/kanban.constants.ts`, alors qu'il servait aussi à `interactions`, `mail-account`, `devis` et `kpi`. Le nom mentait sur son contenu et forçait des modules sans rapport avec le board à dépendre du kanban. `StatutDevis` était lui isolé dans `src/devis/quotes/quote.constants.ts`.

Les deux fichiers ont été fusionnés dans `src/domain/`, hors de tout module feature : aucun module ne possède ce vocabulaire, il ne doit donc vivre dans aucun. Il n'est pas non plus dans `src/common/`, réservé à la plomberie technique (filtres, utils). Les valeurs et les noms n'ont pas changé lors du déplacement.

Toute nouvelle constante de domaine va dans `src/domain/`, jamais dans un module.

---

## 2. Endpoints

| Méthode | Route | Rôle |
|---|---|---|
| `GET` | `/api/commercial/kanban/leads` | leads filtrés par statut |
| `PATCH` | `/api/commercial/kanban/lead/:column/:tag_transition` | applique une transition |
| `PATCH` | `/api/commercial/kanban/leads/:idLead/priority` | marque un lead prioritaire |

Le `GET` exige un `projectId` UUID. Il accepte aussi `search` et des **valeurs de `Column`** dans `statuses` (répétable : `?statuses=nouveau&statuses=a_recontacter`). Il n'y a plus de table de correspondance : la valeur reçue est celle stockée en base, validée par `@IsEnum(Column, { each: true })`.

`statuses` est optionnel dans le DTO, mais son omission transmet actuellement un tableau vide au filtre `.in()`. Elle ne signifie donc pas « toutes les colonnes » ; ce comportement doit être clarifié avant d'en faire un contrat d'API.

Seul le paramètre `tag_transition` contient des espaces (`en_qualification - devis_a_envoyer`) et doit donc être encodé (`%20`). Les valeurs de `column` n'en contiennent pas.

---

## 3. Le chemin d'une transition

```
PATCH /lead/:column/:tag_transition
      │
      ├─ ParseEnumPipe        valide :column et :tag_transition contre les enums
      │                       (kanban.controller.ts)
      ├─ ColumnResolver       colonne → service de colonne
      ├─ <Colonne>Service     switch sur la transition
      │   └─ validateAs()     payload → DTO typé, ou 400
      ├─ handler              décide statut cible + interactions à tracer
      └─ applyTransition()    une seule écriture atomique
```

Chaque couche a une responsabilité et une seule :

**Le contrôleur** valide la forme des paramètres d'URL. Les pipes sont instanciés une fois au niveau module — sans eux, les types `Column` / `Transition` s'effaceraient à l'exécution et n'importe quelle chaîne passerait.

**Le resolver** (`columns/column.resolver.ts`) associe une colonne à son service. Comme le pipe garantit déjà que la colonne est valide, une absence dans la map signifie qu'aucun service n'est enregistré — colonne non implémentée ou terminale — et produit un `501`.

**Le service de colonne** route sur la transition, **puis** valide. Cet ordre est important : une transition valide dans l'enum mais interdite depuis cette colonne sort en 422 sans que le payload soit examiné, et chaque transition autorisée valide exactement son propre DTO. Une valeur absente de l'enum a déjà été rejetée en 400 par le contrôleur.

**Le handler** porte le scénario : il pose en dur le statut d'arrivée et le type des interactions. Ces valeurs ne viennent jamais du client — c'est la transition qui les détermine.

**Le repository** traduit le domaine en colonnes SQL et appelle la fonction Postgres. La transition peut aussi porter une mise à jour de devis optionnelle.

### Invariants non encore garantis

Le chemin décrit ci-dessus valide la forme d'une transition, mais pas encore tous ses invariants de sécurité :

- aucun utilisateur courant n'est transmis au Kanban, donc l'accès au projet du lead n'est pas vérifié ;
- `idCommercial` vient du payload et peut différer de l'utilisateur authentifié ;
- `:column` sélectionne un service, mais n'est jamais comparé au `lead_status` stocké avant l'écriture.

Le contrôle du tenant, l'identité de l'auteur et la précondition sur le statut source doivent être intégrés à ce chemin. Le dernier contrôle doit faire partie de l'écriture atomique pour éviter aussi les rejeux et les transitions concurrentes.

---

## 4. Validation des payloads

`columns/payload.validator.ts` expose `validateAs(cls, payload)` : `plainToInstance` → `validate` → instance typée, ou `BadRequestException`.

Deux options y sont centralisées :

```ts
{ whitelist: true, forbidNonWhitelisted: true }
```

Un champ absent du DTO est **rejeté**, pas ignoré. C'est délibéré : les champs qu'un client pourrait être tenté d'envoyer (statut d'arrivée, type d'interaction, auteur) sont des valeurs dérivées par le service. Les recevoir est une erreur du client, pas une donnée à écarter en silence.

**Règle pour écrire un DTO de transition** : il ne porte que ce que le client seul peut connaître.

| Nature | Exemples | Où ça vit |
|---|---|---|
| Saisi par le commercial | note, durée d'appel, issue de l'appel | dans le DTO |
| Décidé par la transition | statut d'arrivée, type d'interaction, auteur | en dur dans le handler |

`idLead` et, selon le cas, `idQuote` identifient les ressources ciblées et doivent être autorisés côté service. `idCommercial` ne respecte pas encore cette règle dans les DTO existants : il doit disparaître du payload au profit de l'utilisateur authentifié.

---

## 5. Écriture atomique

Une transition écrit le statut du lead **et** les interactions qui le tracent. Ces écritures doivent aboutir ensemble : un lead déplacé sans son événement d'audit rend l'historique incohérent, et rien en base ne rattrape l'écart (aucun trigger, les règles vivent en couche applicative).

`supabase-js` n'expose pas de transaction : PostgREST traite chaque requête indépendamment. La solution est une fonction Postgres appelée en `.rpc()` — **un appel = une instruction = une transaction**.

```sql
kanban_apply_transition(
  p_lead_id uuid,
  p_lead_status text,
  p_interactions jsonb,
  p_quote_id uuid DEFAULT NULL,
  p_quote_status text DEFAULT NULL
)
```

Définie dans `database/schema.sql`, section `FONCTIONS`. `LANGUAGE plpgsql`, `RETURNS void` : elle met à jour le lead, insère les interactions via `jsonb_to_recordset` et, si les deux paramètres de devis sont présents, met aussi à jour `devis_status` dans la même transaction.

La fonction ne décide pas des statuts métier, mais elle vérifie qu'un devis ciblé appartient bien au lead et lève `P0002` sinon. Elle ne vérifie en revanche ni le tenant ni le statut source réel du lead.

Côté TypeScript, `KanbanRepository.applyTransition()` :

```ts
await this.kanbanRepository.applyTransition({
  idLead: dto.idLead,
  leadStatus: Column.DEVIS_ENVOYE,
  interactions: [
    {
      idCommercial: dto.idCommercial,
      type: InteractionsType.CHANGEMENT_STATUT,
      auteur: InteractionActorType.COMMERCIAL,
      contenu: tag_transition,
    },
  ],
  quote: {
    idQuote: dto.idQuote,
    quoteStatus: StatutDevis.ENVOYE,
  },
})
```

Le lead n'est pas répété dans chaque interaction : il est porté par la transition, donc commun à toutes. Le devis est lui aussi porté une seule fois par la mise à jour optionnelle ; une interaction `reponse_devis` peut en plus référencer son `idQuote` pour l'audit. Les champs optionnels omis ne sont pas sérialisés et la colonne reste `NULL`.

---

## 6. Codes de réponse d'une transition

| Situation | Code |
|---|---|
| Colonne ou transition hors enum, payload invalide, champ inconnu | `400` |
| Lead, commercial ou devis inexistant (violation de FK `23503`, ou devis non rattaché au lead `P0002`) | `404` |
| Conflit d'unicité (`23505`) | `409` |
| Transition valide mais non autorisée depuis cette colonne | `422` |
| Colonne légitime sans service enregistré, y compris une colonne terminale | `501` |
| Erreur Postgres inattendue | `500` |

Ces natures d'erreur sont distinctes. Le mapping des codes Postgres se fait dans `KanbanRepository.handleError`.

Note : la fonction SQL ne vérifie pas explicitement qu'un lead a été mis à jour. Un identifiant inexistant fait échouer l'`INSERT` sur la clé étrangère, ce qui donne le `23503` traduit en `404`, tant que **toute transition écrit au moins une interaction**. Le contrat autorisant actuellement un tableau vide, cet invariant reste fragile.

---

## 7. État actuel

**11 transitions sur 14** sont implémentées côté backend.

| Colonne | Service | Transitions sortantes |
|---|---|---|
| `nouveau` | ✅ | 1/1 |
| `en_qualification` | ✅ | 3/3 |
| `devis_a_envoyer` | ✅ | 1/1 |
| `a_recontacter` | ✅ | 2/2 |
| `devis_envoyé` | ✅ | 1/2 |
| `a_repondu` | ✅ | 3/3 |
| `a_relancer` | ❌ | 0/2 |
| `acquis`, `perdu` | — | terminaux, aucun service nécessaire |

---

## 8. Ajouter une transition

1. Déclarer la valeur dans `Transition` (`src/domain/domain.constants.ts`) si elle n'existe pas.
2. Créer le DTO dans `columns/<colonne>/dto/` — uniquement les champs saisis par le client.
3. Ajouter un `case` dans le `switch` du service, avec `await validateAs(<Dto>, payload)`.
4. Écrire le handler privé : statut d'arrivée en dur, interactions construites explicitement, un seul `applyTransition`.
5. Si la transition affecte un devis, fournir `quote: { idQuote, quoteStatus }` et, si nécessaire, rattacher `idQuote` à l'interaction d'audit.
6. Tester le cas nominal, le payload invalide, la transition interdite et les préconditions de statut/accès.

### Ajouter une colonne

1. Créer `columns/<colonne>/<colonne>.service.ts` implémentant `IColumnService`.
2. L'enregistrer dans `ColumnResolver` et dans les `providers` de `KanbanModule`.

Le message d'erreur de fin de `process()` doit citer la bonne colonne — c'est le piège classique du copier-coller entre services.

---

## 9. Directions d'extension

### Effets devis déjà intégrés

L'arbitrage sur la transaction a été tranché : `kanban_apply_transition` sait maintenant modifier un devis en même temps que le lead et ses interactions.

| Transition | Effet actuel sur le devis |
|---|---|
| `devis_a_envoyer → devis_envoyé` | `devis_status = 'envoyé'` |
| `a_repondu → acquis` | `devis_status = 'payé'` |
| `a_repondu → devis_a_envoyer` | `devis_status = 'refusé'` |
| `a_repondu → perdu` | `devis_status = 'refusé'` |

Cette intégration reste incomplète : `sent_at` n'est pas renseigné lors de l'envoi, et le passage à `payé` ne porte aucun horodatage. Surtout, `payé` ne signifie pas la même chose que `signé` ; la règle métier doit être arbitrée avec le parcours public et les KPI.

### Transitions et relances restantes

Trois transitions n'ont pas encore de handler :

| Transition | Écriture supplémentaire probable |
|---|---|
| `devis_envoyé → a_relancer` | `devis_status = 'a_relancer'`, création ou mise à jour d'une relance |
| `a_relancer → devis_envoyé` | `devis_status = 'envoyé'`, clôture de la relance |
| `a_relancer → perdu` | `devis_status = 'refusé'`, clôture de la relance |

La table `relances` existe dans le schéma mais n'est utilisée par aucun code backend. La fonction SQL ne sait pas encore l'écrire. Cette extension doit rester atomique avec le mouvement du lead, le statut du devis et l'interaction d'audit.

### Réponse publique à un devis

Le parcours public écrit aujourd'hui `devis_status = 'signé'` ou `'refusé'` directement dans le repository devis. Il ne déclenche ni `devis_envoyé → a_repondu`, ni interaction `reponse_devis`. Le lead et son devis peuvent donc diverger.

Il faut décider si la réponse publique doit appeler une orchestration Kanban commune ou seulement enregistrer un événement ensuite traité par le commercial. Dans les deux cas, les transitions autorisées du devis doivent être explicites : le service protège les états `signé` et `refusé`, mais pas `payé`, et les écritures du repository ne conditionnent pas atomiquement l'`UPDATE` au statut lu. Les courses restent donc possibles.

### Tracer un appel sans déplacer la carte

`applyTransition` écrit **toujours** `lead_status`, et `process()` exige une `Transition`. Le kanban n'a donc aucun moyen de journaliser une interaction sans mouvement — par exemple un appel qui n'aboutit à aucune décision.

Ce cas est aujourd'hui couvert par `POST /api/commercial/interactions`, qui insère sans toucher au statut. Tant que ce besoin existe, cet endpoint ne peut pas être supprimé au profit du kanban.

### Couverture de tests

Une spec couvre deux branches de `AReponduColumnService` : les passages vers `devis_a_envoyer` et `perdu`. La branche `acquis`, les autres services de colonne, le resolver et le repository ne sont pas couverts. `validateAs` est traversé par les deux cas nominaux, mais n'a pas de test dédié et ses chemins d'erreur ne sont pas couverts.

Les prochains tests doivent aussi verrouiller les invariants absents aujourd'hui : projet inaccessible, identité de l'auteur, statut source différent, rejeu et concurrence.

---

## 10. Décisions passées

Une couche `domain/state` orchestrait auparavant les changements de statut : elle **dérivait** le statut du lead depuis l'issue d'un appel (`nrp → a_recontacter`) ou le statut d'un devis (`brouillon → devis_a_envoyer`), via une fonction Postgres `apply_lead_state_change`.

Elle a été supprimée. Ce qui a disparu avec elle :

- les dérivations automatiques appel → statut et devis → statut ;
- la règle « pas de rappel pour un lead jamais appelé » ;
- le vocabulaire concurrent `LeadStatus`, dont la valeur `intéressé` a été remplacée par `Column.EN_QUALIFICATION`.

Conséquence directe à connaître : **créer un devis ne déplace plus le lead**, et **un appel sans réponse ne bascule plus en « à recontacter »**. Ces comportements doivent être reportés dans des transitions kanban explicites si on les veut.

La création de devis exige désormais un lead en `devis_a_envoyer` (`CommercialQuotesService`).
