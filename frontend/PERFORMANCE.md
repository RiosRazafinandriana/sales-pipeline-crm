# Politique de performance frontend

La performance est une contrainte d'architecture de Monetiq Flow, au même
niveau que la maintenabilité et la correction fonctionnelle. Toute nouvelle
fonctionnalité frontend doit préserver un chargement initial léger et ne charger
son code spécialisé qu'au moment où l'utilisateur en a besoin.

## Budget de référence

Le build de référence établi le 11 août 2026 produit environ :

- JavaScript initial : 325 Ko minifié, 101,5 Ko gzip ;
- CSS initial : 26,7 Ko minifié, 6,1 Ko gzip ;
- page dashboard commercial : 55,2 Ko minifié, 17,5 Ko gzip ;
- moteur GrapesJS : isolé dans des chunks différés, jamais dans le chargement
  initial.
- éditeur visuel de devis (`react-rnd`) : environ 69,8 Ko minifié / 20,1 Ko gzip,
  isolé et chargé uniquement à l'ouverture du studio ou de la personnalisation.

Ces valeurs sont des plafonds à préserver, pas des objectifs à remplir. Une
augmentation significative doit être expliquée, mesurée et compensée si
possible.

## Règles obligatoires

### Routes

- Toute nouvelle page doit être chargée avec `lazyRouteElement()`.
- Les layouts, guards et providers communs peuvent rester synchrones.
- Une page publique ne doit jamais importer indirectement un portail complet.
- Le loader partagé doit être utilisé pendant le chargement d'une route.

### Composants lourds

- Les éditeurs, SDK externes, graphiques complexes, modales importantes et
  tunnels rarement ouverts doivent utiliser `React.lazy()` ou `import()`.
- Un composant déclenché uniquement après un clic ne doit pas alourdir le bundle
  de sa page avant ce clic.
- Les bibliothèques lourdes comme GrapesJS doivent rester derrière une frontière
  d'import dynamique.
- Les éditeurs de devis et leurs futures extensions doivent rester dans le chunk
  `QuoteDesignEditor` ; ne pas les importer dans le routeur ou le layout global.

### CSS

- Les styles propres à un composant lourd doivent vivre dans son propre fichier
  CSS Module.
- Un composant partagé ne doit pas importer la feuille complète d'une page ou
  d'un dashboard.
- Les gros fichiers CSS doivent être découpés par responsabilité lorsque cela
  permet leur chargement différé.

### Dépendances

- Ne pas ajouter de dépendance quand une API native ou un utilitaire existant
  suffit.
- Toute nouvelle dépendance doit être réellement importée et justifier son poids.
- Retirer les dépendances devenues inutilisées du manifeste et du lockfile.
- Le frontend continue d'appeler le backend pour les opérations métier ; il ne
  doit pas réintroduire un client Supabase sans décision d'architecture explicite.

### Données et réseau

- Utiliser React Query pour le cache et la déduplication des requêtes serveur.
- Éviter les appels tant que leurs paramètres obligatoires ne sont pas connus.
- Invalider uniquement les clés de requête concernées par une mutation.
- Ne pas précharger automatiquement les écrans ou SDK rarement consultés.
- Compresser/redimensionner les images avant stockage en data URL et conserver
  une limite stricte de poids, afin de ne pas gonfler les requêtes ni les
  snapshots de devis.

## Vérification avant livraison

Depuis `frontend/` :

```bash
npm run lint
npm run build
```

La livraison est acceptable lorsque :

- le lint ne produit aucune erreur ;
- le build TypeScript/Vite réussit ;
- le JS et le CSS initiaux ne dépassent pas le budget de référence sans raison
  documentée ;
- les nouveaux écrans apparaissent comme des chunks distincts dans la sortie du
  build ;
- les bibliothèques lourdes n'apparaissent pas dans le chunk `index` ;
- les parcours modifiés ont été vérifiés au minimum sur desktop et mobile.

L'avertissement Vite concernant un chunk supérieur à 500 Ko est toléré pour
GrapesJS tant que celui-ci reste isolé et chargé uniquement à l'ouverture du
studio e-mail. Tout autre chunk dépassant ce seuil doit être étudié.

## Revue de code

Lors d'une revue, vérifier systématiquement :

1. si une nouvelle route est différée ;
2. si une modale ou un SDK peut être chargé après interaction ;
3. si le CSS ajouté est local au composant ;
4. si une dépendance ou un import augmente le chunk initial ;
5. si les tailles avant/après sont indiquées lorsqu'un changement touche
   l'architecture frontend.
