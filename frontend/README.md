# Frontend Monetiq Flow

Application React et TypeScript construite avec Vite. Elle contient les portails
client et commercial, le Kanban, les devis, les interactions, l'agenda et le
centre de validation des relances.

## Démarrage

```bash
npm install
npm run dev
```

## Vérifications

```bash
npm run build
npm run lint
```

## Performance

La performance est une contrainte d'architecture du frontend. Toute nouvelle
page doit conserver le chargement différé des routes, isoler les bibliothèques
lourdes et respecter les budgets de bundle documentés dans
[PERFORMANCE.md](PERFORMANCE.md).

La checklist de ce guide doit être appliquée avant chaque livraison frontend.

## Organisation

- `src/portals/client/` : configuration et pilotage par le client.
- `src/portals/commercial/` : actions quotidiennes des commerciaux.
- `src/features/` : fonctionnalités partagées, API, hooks et modèles.
- `src/shared/` : composants et infrastructure transverses.

La logique métier de transition ne doit pas être dupliquée dans les composants.
Le frontend choisit une action déclarée, appelle l'API et laisse le backend
valider le statut source, les droits et la concurrence.

## Relances

- Le portail client configure le plan sur `/client/automations/policy`.
- Le portail commercial valide les échéances sur `/commercial/automations`.
- Les tâches `À valider` sont toujours affichées avant les échéances futures.
- Le Kanban affiche les badges `à valider`, `prévue`, `envoyée` et `cycle terminé`.
- Les mises à jour serveur invalident les requêtes React Query concernées et les
  événements SSE synchronisent le Kanban entre utilisateurs.

La documentation fonctionnelle complète se trouve dans
[`../monetiq_flow_guide_fonctionnel_kanban.md`](../monetiq_flow_guide_fonctionnel_kanban.md).
