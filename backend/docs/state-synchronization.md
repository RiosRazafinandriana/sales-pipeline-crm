# Synchronisation des états (lead / appel / devis)

Tout ce qui touche au statut d'un lead vit dans `src/domain/state/`. Cette fiche explique
comment la couche est organisée, comment la lire, et surtout **comment l'étendre sans
casser les garanties**.

## L'invariant fondateur

> `RpcStateWriter` est le seul écrivain de `qualified_leads.lead_status`.

Aucun repository, aucun service, aucun contrôleur ne fait d'`UPDATE` sur cette colonne.
C'est ce qui garantit qu'un changement de statut ne peut pas exister sans son interaction
`changement_statut` associée — statut et piste d'audit ne peuvent pas diverger.

Corollaire pour Make / les automatisations : **elles n'écrivent qu'à l'INSERT** (l'état
initial vient des `DEFAULT` du schéma). Tout changement passe par le backend. Cet
invariant est aujourd'hui tenu par **convention, pas par la base** : Make se connecte avec
la `service_role` key, qui contourne la RLS. Le bloc `REVOKE UPDATE` est présent mais
commenté dans `database/schema.sql` (section RLS), prêt si Make reçoit un jour un rôle
dédié.

## Les trois couches

| Couche | Fichier | Rôle |
|---|---|---|
| Règles (pure, sans I/O) | `lead-state.rules.ts` | décide *quoi* faire : cible, échéance, légalité |
| Orchestrateur | `lead-lifecycle.service.ts` | fait les lectures, construit l'audit, appelle l'écrivain |
| Exécuteur transactionnel | `rpc-state-writer.ts` + fonction Postgres | écrit tout en une transaction, **zéro règle métier** |

La couche de règles ne fait aucun appel réseau ni base : elle se teste sans mock. Quand une
règle a besoin d'une information en base (voir `requiresExistingCall` plus bas), elle
**exprime la précondition** et laisse l'orchestrateur l'exécuter.

L'écriture atomique passe par `apply_lead_state_change(p_lead_update, p_interactions)`
(`database/schema.sql`), nécessaire parce que supabase-js n'a pas de transaction
multi-tables. Cette fonction applique l'`UPDATE` du statut **et** les `INSERT`
d'interactions ensemble. Elle ne porte aucune décision : elle exécute un plan déjà arbitré.

## Le vocabulaire

Trois enums, chacun propriétaire de son domaine :

| Enum | Fichier | Valeurs |
|---|---|---|
| `LeadStatus` | `domain/state/lead-status.enum.ts` | nouveau, intéressé, a_recontacter, devis_a_envoyer, devis_envoyé, a_relancer, acquis, a_repondu, perdu |
| `StatutAppel` | `interactions/interactions.constants.ts` | a_repondu, nrp, non_attribué |
| `StatutDevis` | `devis/quotes/quote.constants.ts` | brouillon, envoyé, a_relancer, signé, refusé, payé |

⚠️ **Deux valeurs se ressemblent d'un enum à l'autre et ne veulent pas dire la même
chose** : `a_relancer` existe dans `StatutDevis` (le devis est à relancer) *et* dans
`LeadStatus` ; `a_repondu` existe dans `StatutAppel` (l'issue de l'appel) *et* dans
`LeadStatus`. Dans la table de règles, la source est toujours préfixée
(`devis:a_relancer`, `appel:a_repondu`), ce qui lève l'ambiguïté au point d'usage.

Ces valeurs sont les chaînes **exactes** stockées en base, accents compris. Les colonnes
sont des `TEXT` libres sans `CHECK` : les types TypeScript sont une aide à la lecture, pas
une garantie. C'est pourquoi le code tolère un statut inconnu au runtime plutôt que de
planter.

## La table des règles

Un seul endroit décrit ce que chaque événement autorise, dans `lead-state.rules.ts` :

```ts
export const LEAD_RULES: Readonly<Record<LeadEventKey, LeadRule>> = {
  'appel:nrp': { targets: [LeadStatus.A_RECONTACTER], recontact: 'interdite' },
  ...
}
```

Trois champs, et c'est tout :

- **`targets`** — les cibles admissibles. La cardinalité porte le sens :
  - `0` → l'événement ne touche pas au statut du lead ;
  - `1` → la cible est imposée, l'utilisateur n'a rien à arbitrer ;
  - `N` → le choix de l'utilisateur (`chosenLeadStatus`) tranche, et il est **obligatoire**.
- **`recontact`** — `'sur_a_recontacter'` : une date est exigée si (et seulement si) la
  cible résolue est `a_recontacter`. `'interdite'` : aucune date n'est acceptée.
- **`requiresExistingCall`** — optionnel. Vérifie qu'un appel existe déjà avant de poser
  une échéance : on ne programme pas un rappel pour quelqu'un qu'on n'a jamais tenté de
  joindre. Absent (donc faux) pour les événements qui **apportent eux-mêmes** l'appel.

Contenu actuel :

| Clé | Cibles | Rappel |
|---|---|---|
| `manuel` | tous les statuts | sur a_recontacter, appel préalable exigé |
| `appel:a_repondu` | intéressé, perdu, a_recontacter | sur a_recontacter |
| `appel:nrp` | a_recontacter | interdite |
| `appel:non_attribué` | — | interdite |
| `devis:brouillon` | devis_a_envoyer | interdite |
| `devis:envoyé` | devis_envoyé | interdite |
| `devis:a_relancer` | a_relancer | interdite |
| `devis:signé` `devis:refusé` `devis:payé` | — | interdite |

`manuel` vise « tous les statuts » parce qu'un geste du kanban peut viser n'importe quoi :
c'est la table des transitions, ci-dessous, qui tranche la légalité depuis l'état courant.

## La table des transitions

`LEAD_TRANSITIONS` déclare, pour chaque statut, ceux qu'on peut atteindre depuis lui.

| Depuis | Vers |
|---|---|
| nouveau | intéressé, perdu, a_recontacter |
| intéressé | devis_a_envoyer |
| a_recontacter | intéressé, perdu |
| devis_a_envoyer | devis_envoyé |
| devis_envoyé | a_relancer |
| a_relancer, acquis, a_repondu, perdu | — |

Deux règles métier encodées ici méritent d'être connues :

- **`intéressé` est un point de non-retour.** Une fois qualifié, le lead part vers le flux
  devis ; on ne redescend pas vers la prospection téléphonique. Cela verrouille les deux
  chemins d'un coup : le déplacement manuel comme la dérivation d'un appel.
- **`a_repondu` est volontairement flottant** : ni entrée ni sortie. Il est déclaré pour
  que la colonne kanban « Client ayant répondu » interroge une valeur connue du domaine,
  mais son rôle dans le tunnel n'est pas tranché. Un test verrouille cet état de fait et
  tombera le jour où quelqu'un le câblera.

Les deux tables sont indépendantes et pourraient se contredire — une règle visant un
statut qu'aucune transition n'ouvre produirait un 422 systématique. Un test de cohérence
dans `lead-state.rules.spec.ts` vérifie que ça n'arrive pas.

## Le parcours d'un événement

`LeadLifecycleService.apply()` est le **point d'entrée unique**, quelle que soit la source :

```ts
await leadLifecycle.apply({
  leadId,
  event: { source: 'appel', outcome: StatutAppel.NRP },
  actor: user,
  chosenLeadStatus,   // si la règle laisse plusieurs cibles
  recontactDate,      // si la règle en attend une
  interactions: [row] // ce que l'événement apporte (ex. la ligne `appel`)
});
```

Déroulé :

1. `resolveLeadEvent()` — arbitre la cible et valide l'échéance, ou lève.
2. **Cible nulle** → on écrit ce que l'événement apporte, et rien du tout s'il n'apporte
   rien (pas même une lecture en base). C'est le cas d'un appel `non_attribué` : il est
   tracé, le lead ne bouge pas.
3. Lecture du statut courant → 404 si le lead n'existe pas.
4. Précondition `requiresExistingCall`, si la règle l'exige → 422.
5. Si le statut change, `assertLeadTransition()` → 422 si illégale.
6. Construction du plan : interactions apportées, puis l'audit `changement_statut`, puis
   l'éventuel `rappel`. **L'ordre est significatif** et vérifié par les tests.
7. Si le statut ne change pas et qu'il n'y a rien à écrire → no-op, aucune écriture.
8. Écriture atomique via le writer.

Le résultat renvoie `{ changed, rescheduled, lead, interactions }`.

## Les garde-fous de compilation

C'est le mécanisme central à comprendre avant d'ajouter quoi que ce soit.

```ts
type LeadEventKey = 'manuel' | `appel:${StatutAppel}` | `devis:${StatutDevis}`;
export const LEAD_RULES: Readonly<Record<LeadEventKey, LeadRule>> = { ... }
```

Le type des clés se déduit des enums. **Ajouter une valeur à `StatutAppel` ou
`StatutDevis` casse la compilation** tant qu'aucune règle n'est déclarée pour elle :

```
error TS2741: Property '"devis:expiré"' is missing in type ... but required in
type 'Readonly<Record<LeadEventKey, LeadRule>>'
```

Même mécanisme pour `LEAD_TRANSITIONS`, un `Record<LeadStatus, ...>` : ajouter un statut de
lead force à déclarer ses sorties.

On ne peut donc pas introduire un statut « à moitié », qui existerait en base sans que
personne ait décidé de son effet. **Si le compilateur t'oblige à remplir une case, remplis-la
explicitement** — `targets: []` est une décision valable (« cet événement ne déplace pas le
lead »), mais c'en est une.

## Comment étendre

**Ajouter une règle sur une source existante** — une ligne dans `LEAD_RULES`, plus
l'entrée correspondante dans `LEAD_TRANSITIONS` si la cible n'était pas atteignable.
Exemple : brancher `devis:signé → acquis` demande `targets: [LeadStatus.ACQUIS]` et
d'ouvrir `devis_envoyé → acquis`.

**Ajouter un statut** (de devis, d'appel ou de lead) — l'ajouter à l'enum, puis suivre les
erreurs de compilation. Elles listent exactement les cases à remplir.

**Ajouter une source d'événement** (relances, paiement, mail…) — deux gestes :

1. une variante dans l'union `LeadEvent` et son cas dans `leadEventKey()` ;
2. les lignes correspondantes dans `LEAD_RULES`.

Aucune nouvelle méthode publique, aucun nouveau fichier. L'appelant utilise le même
`apply()` que les autres.

## Erreurs et codes HTTP

Les règles lèvent des erreurs de domaine (`state.errors.ts`), traduites en HTTP par
`state-http.mapper.ts` :

| Erreur | HTTP |
|---|---|
| `IllegalTransitionError` | 422 |
| `MissingOutcomeChoiceError`, `InvalidOutcomeChoiceError` | 400 |
| `MissingRecontactDateError`, `UnexpectedRecontactDateError`, `InvalidRecontactDateError` | 400 |
| lead introuvable (orchestrateur) | 404 |
| rappel sans appel préalable (orchestrateur) | 422 |

Les messages nomment l'événement fautif (ex. `appel:non_attribué`). Les tests portent sur
les **types** d'erreur, pas sur les libellés : ceux-ci peuvent évoluer librement.

## Périmètre actuel du câblage

Trois appelants émettent aujourd'hui des événements :

| Source | Où | Événement |
|---|---|---|
| kanban | `kanban.controller.ts`, `PATCH /api/commercial/kanban/lead/:id` | `manuel` |
| interaction de type appel | `interactions.service.ts` | `appel:<issue>` |
| création de devis | `commercial-quotes.service.ts` | `devis:brouillon` |

**Le tunnel s'arrête volontairement à `devis_a_envoyer`.** Les règles `devis:envoyé`,
`devis:a_relancer`, `devis:signé`, `devis:refusé` et `devis:payé` sont déclarées mais
**jamais émises**, parce que rien dans le backend ne fait sortir un devis de `brouillon` :
il n'existe aucun `UPDATE` sur `devis_status`, aucun endpoint d'envoi ou de signature. Les
statuts terminaux (`acquis`, `perdu`) sont donc inatteignables aujourd'hui.

C'est un choix d'itération, pas un oubli. La suite du tunnel — point d'écriture du statut
de devis, dérivations vers `acquis`/`perdu`, transitions correspondantes — est un chantier
identifié à traiter séparément.

## Limites connues côté appelants

À savoir avant de déboguer un « ça ne marche pas » :

- **Trois des quatre boutons d'avancement du kanban envoient un vocabulaire invalide.**
  `CommercialDashboardPage.tsx` envoie `newStatusLead: "en_attente_reponse"` (une clé de
  colonne kanban, pas un statut de lead → 400) et `"a_repondu"` (statut valide mais
  flottant, aucune transition entrante → 422). Seul « Contact établi » (`intéressé`)
  fonctionne.
- **Le front déplace la carte avant l'appel et ne fait aucun rollback en cas d'échec**,
  ce qui masque le point précédent : l'écran affiche une progression que la base n'a pas
  enregistrée.
- Les tables `relances` et `reponses` existent au schéma mais **aucun code backend ne les
  lit ni ne les écrit**.

## Tests

`npx jest` — 88 tests, dont deux suites sur cette couche :

- `lead-state.rules.spec.ts` — couche pure : cibles par événement, échéances, transitions,
  exhaustivité des deux tables, cohérence règles ↔ transitions.
- `lead-lifecycle.service.spec.ts` — orchestrateur, avec un faux reader et un faux writer :
  vérifie les plans d'écriture produits, l'ordre des interactions, les no-op et les codes
  HTTP.

Un changement de comportement doit se voir dans ces deux fichiers. S'ils passent encore
sans modification après un refactor, c'est bon signe ; s'il faut les réécrire, c'est que le
comportement a bougé — vérifie que c'était voulu.
