# Frontend Architecture

Ce projet est une application React + TypeScript conçue pour un SaaS multi-client.

L’application est organisée pour supporter :

- plusieurs clients ;
- plusieurs projets par client ;
- plusieurs portails utilisateur ;
- des vues différentes selon les rôles et permissions ;
- des dashboards ;
- des listes de données ;
- des appels API structurés ;
- une séparation claire entre pages, features, entités métier et composants partagés.

L’objectif principal de cette architecture est de garder le projet lisible, maintenable et évolutif à mesure que le SaaS grandit.

---

## Stack technique

Le frontend utilise principalement :

```txt
React
TypeScript
React Router
TanStack React Query
Supabase ou API backend selon le projet
CSS Modules ou système de style existant
```

Les packages essentiels sont :

```bash
npm install react-router @tanstack/react-query
```

Si Supabase est utilisé côté frontend :

```bash
npm install @supabase/supabase-js
```

---

## Pourquoi cette architecture ?

Une structure classique comme celle-ci :

```txt
src/
  components/
  pages/
  services/
  hooks/
  utils/
```

peut fonctionner au début, mais devient vite difficile à maintenir dans un SaaS.

Le problème est que les fichiers sont regroupés par type technique, pas par responsabilité métier. Avec le temps, on obtient souvent :

```txt
components/ avec trop de composants différents
services/ avec toute la logique API mélangée
hooks/ avec des hooks sans contexte clair
pages/ qui deviennent trop grosses
```

Pour éviter cela, ce projet adopte une architecture orientée responsabilités :

```txt
app/       -> configuration globale de l'application
layouts/   -> structures visuelles principales
portals/   -> pages par espace utilisateur
features/  -> actions utilisateur
entities/  -> objets métier
shared/    -> code générique réutilisable
```

---

## Structure globale

```txt
src/
  app/
    main.tsx
    App.tsx
    router/
      router.tsx
      routes.tsx
      guards/
        AuthGuard.tsx
        ClientGuard.tsx
        ProjectGuard.tsx
        PermissionGuard.tsx
        PortalGuard.tsx
    providers/
      AppProviders.tsx
      QueryProvider.tsx
      AuthProvider.tsx
      ClientProvider.tsx
      ProjectProvider.tsx
    config/
      env.ts
      app.config.ts

  layouts/
    ClientLayout/
      ClientLayout.tsx
      ClientSidebar.tsx
      ClientHeader.tsx

    AdminLayout/
      AdminLayout.tsx
      AdminSidebar.tsx
      AdminHeader.tsx

    CommercialLayout/
      CommercialLayout.tsx
      CommercialSidebar.tsx
      CommercialHeader.tsx

  portals/
    client/
      routes.tsx
      navigation.ts
      dashboard/
        ClientDashboardPage.tsx
        widgets/
      leads/
      quotes/
      settings/

    admin/
      routes.tsx
      navigation.ts
      dashboard/
        AdminDashboardPage.tsx
        widgets/
      clients/
      users/
      settings/

    commercial/
      routes.tsx
      navigation.ts
      dashboard/
        CommercialDashboardPage.tsx
        widgets/
      leads/
        LeadsPage.tsx
        LeadDetailsPage.tsx
      devis/
        DevisPage.tsx
        DevisDetailsPage.tsx
      automations/
        AutomationsPage.tsx

  features/
    auth/
      login/
      logout/
      session/
      permissions/
        Can.tsx
        useCan.ts

    leads/
      create-lead/
      update-lead-status/
      assign-lead/
      delete-lead/

    quotes/
      create-quote/
      send-quote/
      validate-quote/

    automations/
      retry-automation/

    clients/
      create-client/
      update-client/

    projects/
      switch-project/
      create-project/
      update-project/

    users/
      invite-user/
      update-role/

  entities/
    client/
      api/
        client.api.ts
        client.queries.ts
      model/
        client.types.ts
      ui/
      lib/

    project/
      api/
        project.api.ts
        project.queries.ts
      model/
        project.types.ts
      ui/
      lib/

    user/
      api/
        user.api.ts
        user.queries.ts
      model/
        user.types.ts
      ui/

    lead/
      api/
        lead.api.ts
        lead.queries.ts
      model/
        lead.types.ts
      ui/
      lib/

    quote/
      api/
        quote.api.ts
        quote.queries.ts
      model/
        quote.types.ts
      ui/

    automation/
      api/
        automation.api.ts
        automation.queries.ts
      model/
        automation.types.ts
      ui/

    activity/
      api/
        activity.api.ts
        activity.queries.ts
      model/
        activity.types.ts
      ui/

  shared/
    api/
      apiClient.ts
      supabaseClient.ts
      queryKeys.ts
      apiError.ts
    ui/
      Button/
      Input/
      Modal/
      Table/
      Badge/
      Loader/
      EmptyState/
    hooks/
      useDebounce.ts
      useDisclosure.ts
    utils/
      formatDate.ts
      formatCurrency.ts
      cn.ts
    constants/
      roles.ts
      permissions.ts
      routes.ts
    types/
      common.types.ts
    styles/
      globals.css
      variables.css
```

---

# Rôle de chaque dossier

## `app/`

Le dossier `app/` contient tout ce qui concerne le démarrage et la configuration globale de l’application.

Il contient :

```txt
main.tsx
App.tsx
router/
providers/
config/
```

Il ne contient pas de logique métier comme les leads, devis, dashboards ou automatisations.

### Exemple

```txt
src/app/
  main.tsx
  App.tsx
  providers/
    AppProviders.tsx
    QueryProvider.tsx
    AuthProvider.tsx
    ClientProvider.tsx
    ProjectProvider.tsx
  router/
    router.tsx
    guards/
```

### À mettre dans `app/`

```txt
Configuration globale
Providers globaux
Router global
Guards globaux
Variables d'environnement centralisées
Point d'entrée React
```

### À ne pas mettre dans `app/`

```txt
LeadTable
DashboardPage
CreateLeadModal
DevisPage
AutomationLogs
Composants métier
Fonctions API métier
```

---

## `layouts/`

Le dossier `layouts/` contient les structures visuelles principales de l’application.

Un layout définit généralement :

```txt
sidebar
header
contenu principal
wrapper général
Outlet React Router
```

Exemple :

```txt
layouts/
  AdminLayout/
  ClientLayout/
  CommercialLayout/
```

Chaque portail peut avoir son layout spécifique.

### Exemple

```tsx
import { Outlet } from "react-router";

export function CommercialLayout() {
  return (
    <div>
      <CommercialSidebar />
      <main>
        <CommercialHeader />
        <Outlet />
      </main>
    </div>
  );
}
```

---

## `portals/`

Le dossier `portals/` contient les pages propres à chaque espace utilisateur.

Dans ce SaaS, il existe plusieurs portails :

```txt
client
admin
commercial
```

Chaque portail contient :

```txt
routes.tsx
navigation.ts
pages métier
widgets locaux
```

### Exemple

```txt
portals/
  commercial/
    routes.tsx
    navigation.ts
    dashboard/
      CommercialDashboardPage.tsx
      widgets/
    leads/
      LeadsPage.tsx
      LeadDetailsPage.tsx
```

### Règle importante

Une page dans `portals/` doit assembler des briques.

Elle peut utiliser :

```txt
features/
entities/
shared/
```

Mais elle ne doit pas contenir directement de logique API brute.

### À éviter dans une page

```tsx
useEffect(() => {
  fetch("/api/leads");
}, []);
```

### À faire

```tsx
const { data: leads, isLoading, error } = useLeads(clientId, projectId);
```

---

## `features/`

Le dossier `features/` contient les actions utilisateur.

Une feature représente généralement une action concrète :

```txt
Créer un lead
Modifier le statut d’un lead
Assigner un lead
Envoyer un devis
Valider un devis
Relancer une automatisation
Inviter un utilisateur
Changer de projet
```

### Exemple

```txt
features/
  leads/
    create-lead/
      CreateLeadModal.tsx
      createLead.api.ts
      useCreateLead.ts

    update-lead-status/
      UpdateLeadStatusButton.tsx
      updateLeadStatus.api.ts
      useUpdateLeadStatus.ts
```

### Règle

Si le code correspond à une action utilisateur, il va dans `features/`.

Exemples :

```txt
create-lead
delete-lead
send-quote
validate-quote
retry-automation
invite-user
update-role
```

---

## `entities/`

Le dossier `entities/` contient les objets métier principaux de l’application.

Exemples :

```txt
client
project
user
lead
quote
automation
activity
```

Une entité décrit :

```txt
son type TypeScript
ses appels API principaux
ses hooks de lecture
ses composants UI liés à cette entité
ses fonctions utilitaires métier
```

### Exemple pour `lead`

```txt
entities/
  lead/
    api/
      lead.api.ts
      lead.queries.ts
    model/
      lead.types.ts
    ui/
      LeadStatusBadge.tsx
      LeadPriorityBadge.tsx
    lib/
      normalizeLead.ts
      formatLeadName.ts
```

### Différence entre `entities/` et `features/`

```txt
entities/lead
= ce qu’est un lead

features/leads/create-lead
= action pour créer un lead
```

Autre exemple :

```txt
entities/quote
= types, API de lecture, UI liée au devis

features/quotes/send-quote
= action d’envoyer un devis
```

---

## `shared/`

Le dossier `shared/` contient le code générique réutilisable partout.

Ce dossier ne doit pas contenir de logique métier spécifique.

### Exemple

```txt
shared/
  api/
    apiClient.ts
    queryKeys.ts
  ui/
    Button/
    Modal/
    Table/
    Loader/
  hooks/
    useDebounce.ts
  utils/
    formatDate.ts
    formatCurrency.ts
  constants/
    roles.ts
    permissions.ts
  types/
    common.types.ts
  styles/
    globals.css
```

### À mettre dans `shared/`

```txt
Button générique
Modal générique
Table générique
Loader générique
formatDate
formatCurrency
apiClient
queryKeys
types communs
```

### À ne pas mettre dans `shared/`

```txt
LeadStatusBadge
QuoteStatusBadge
ClientBadge
ProjectSwitcher métier
AutomationStatusBadge
```

Ces composants sont liés au métier et doivent aller dans `entities/<entity>/ui/`.

---

# Organisation API

Le projet sépare les appels API en deux types de fichiers :

```txt
*.api.ts
*.queries.ts
```

## `*.api.ts`

Un fichier `*.api.ts` contient les fonctions brutes qui parlent au serveur.

Il ne connaît pas React.

Exemple :

```ts
// entities/lead/api/lead.api.ts

import { apiClient } from "@/shared/api/apiClient";
import type { Lead } from "../model/lead.types";

export async function getLeads(
  clientId: string,
  projectId: string,
): Promise<Lead[]> {
  return apiClient<Lead[]>(`/clients/${clientId}/projects/${projectId}/leads`);
}

export async function getLeadById(
  clientId: string,
  projectId: string,
  leadId: string,
): Promise<Lead> {
  return apiClient<Lead>(
    `/clients/${clientId}/projects/${projectId}/leads/${leadId}`,
  );
}
```

Un fichier `*.api.ts` ne doit pas contenir :

```txt
useQuery
useMutation
useState
useEffect
composants React
```

---

## `*.queries.ts`

Un fichier `*.queries.ts` contient les hooks React Query utilisés par les pages et composants.

Exemple :

```ts
// entities/lead/api/lead.queries.ts

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/queryKeys";
import { getLeadById, getLeads } from "./lead.api";

export function useLeads(
  clientId: string | undefined,
  projectId: string | undefined,
) {
  return useQuery({
    queryKey:
      clientId && projectId
        ? queryKeys.leads.list(clientId, projectId)
        : ["leads", "disabled"],
    queryFn: () => {
      if (!clientId || !projectId) {
        throw new Error("clientId and projectId are required");
      }

      return getLeads(clientId, projectId);
    },
    enabled: Boolean(clientId) && Boolean(projectId),
  });
}

export function useLead(
  clientId: string | undefined,
  projectId: string | undefined,
  leadId: string | undefined,
) {
  return useQuery({
    queryKey:
      clientId && projectId && leadId
        ? queryKeys.leads.detail(clientId, projectId, leadId)
        : ["lead", "disabled"],
    queryFn: () => {
      if (!clientId || !projectId || !leadId) {
        throw new Error("clientId, projectId and leadId are required");
      }

      return getLeadById(clientId, projectId, leadId);
    },
    enabled: Boolean(clientId) && Boolean(projectId) && Boolean(leadId),
  });
}
```

---

# Règle API principale

Les pages ne doivent pas appeler directement :

```txt
fetch
axios
supabase.from
apiClient
```

Les pages doivent utiliser des hooks :

```txt
useLeads()
useLead()
useQuotes()
useCurrentProject()
useAutomationLogs()
useDashboardStats()
```

---

# TanStack React Query

TanStack React Query est utilisé pour gérer le server state, c’est-à-dire les données qui viennent du serveur.

Il permet de gérer proprement :

```txt
loading
error
success
cache
refetch
retry
pagination
filtres
invalidation du cache
données par client/projet
```

---

## `useQuery`

`useQuery` sert à lire des données.

Exemples :

```txt
Lister les leads
Afficher un détail de lead
Récupérer les stats dashboard
Afficher les logs d’automatisation
```

Exemple :

```ts
const { data, isLoading, error } = useLeads(clientId, projectId);
```

---

## `useMutation`

`useMutation` sert à modifier des données.

Il est utilisé pour :

```txt
create
update
delete
actions serveur
```

Exemples :

```txt
Créer un lead
Modifier un statut
Supprimer un devis
Envoyer un devis
Relancer une automatisation
```

Exemple :

```ts
const createLeadMutation = useCreateLead({
  clientId,
  projectId,
});

createLeadMutation.mutate({
  fullName: "Jean Dupont",
  email: "jean@example.com",
});
```

---

# Query Keys

Les query keys définissent comment les données sont stockées dans le cache React Query.

Elles sont centralisées ici :

```txt
src/shared/api/queryKeys.ts
```

Exemple :

```ts
export const queryKeys = {
  clients: {
    all: ["clients"] as const,
    detail: (clientId: string) => ["clients", clientId] as const,
  },

  projects: {
    all: (clientId: string) => ["clients", clientId, "projects"] as const,

    detail: (clientId: string, projectId: string) =>
      ["clients", clientId, "projects", projectId] as const,
  },

  leads: {
    all: (clientId: string, projectId: string) =>
      ["clients", clientId, "projects", projectId, "leads"] as const,

    list: (clientId: string, projectId: string, filters?: unknown) =>
      filters
        ? ([
            "clients",
            clientId,
            "projects",
            projectId,
            "leads",
            "list",
            filters,
          ] as const)
        : ([
            "clients",
            clientId,
            "projects",
            projectId,
            "leads",
            "list",
          ] as const),

    detail: (clientId: string, projectId: string, leadId: string) =>
      ["clients", clientId, "projects", projectId, "leads", leadId] as const,
  },
};
```

---

## Pourquoi inclure `clientId` et `projectId` ?

Dans ce SaaS, les données sont organisées ainsi :

```txt
Client
  Projet
    Leads
    Devis
    Automatisations
    Activités
```

Donc les clés React Query doivent toujours contenir le contexte :

```txt
clientId
projectId
```

Cela évite de mélanger les données entre :

```txt
Client A / Projet 1
Client A / Projet 2
Client B / Projet 1
```

Mauvais exemple :

```ts
["leads"];
```

Bon exemple :

```ts
["clients", clientId, "projects", projectId, "leads"];
```

---

# Multi-client et multi-projet

Le SaaS utilise deux niveaux principaux :

```txt
client
project
```

## Client

Un client représente une entreprise ou un compte SaaS.

Exemple :

```txt
Celebration Voyage
Carcy & Brard
Entreprise X
```

## Project

Un projet appartient à un client.

Exemple :

```txt
Client : Celebration Voyage
  Projet : CRM Leads
  Projet : Automatisation Devis
  Projet : Campagne Commerciale
```

---

## Conventions de nommage

Utiliser :

```txt
clientId
projectId
currentClient
currentProject
ClientProvider
ProjectProvider
useCurrentClient
useCurrentProject
```

Éviter si l’équipe ne le comprend pas :

```txt
tenant
tenantId
```

Le terme `tenant` est courant dans les SaaS, mais peut être moins clair pour les développeurs qui découvrent le projet.

---

# Providers globaux

Les providers globaux sont regroupés dans :

```txt
src/app/providers/
```

## QueryProvider

Active TanStack React Query.

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";

type QueryProviderProps = {
  children: ReactNode;
};

export function QueryProvider({ children }: QueryProviderProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
```

## AppProviders

Regroupe tous les providers globaux.

```tsx
import { ReactNode } from "react";
import { QueryProvider } from "./QueryProvider";
import { AuthProvider } from "./AuthProvider";
import { ClientProvider } from "./ClientProvider";
import { ProjectProvider } from "./ProjectProvider";

type AppProvidersProps = {
  children: ReactNode;
};

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <QueryProvider>
      <AuthProvider>
        <ClientProvider>
          <ProjectProvider>{children}</ProjectProvider>
        </ClientProvider>
      </AuthProvider>
    </QueryProvider>
  );
}
```

---

# Routing

Le routing global se trouve dans :

```txt
src/app/router/
```

Les routes propres à chaque portail se trouvent dans :

```txt
src/portals/<portal>/routes.tsx
```

Exemple :

```txt
portals/
  admin/
    routes.tsx
  client/
    routes.tsx
  commercial/
    routes.tsx
```

---

## Exemple de routing global

```tsx
import { createBrowserRouter } from "react-router";
import { AdminLayout } from "@/layouts/AdminLayout/AdminLayout";
import { ClientLayout } from "@/layouts/ClientLayout/ClientLayout";
import { CommercialLayout } from "@/layouts/CommercialLayout/CommercialLayout";
import { adminRoutes } from "@/portals/admin/routes";
import { clientRoutes } from "@/portals/client/routes";
import { commercialRoutes } from "@/portals/commercial/routes";
import { AuthGuard } from "./guards/AuthGuard";
import { ProjectGuard } from "./guards/ProjectGuard";

export const router = createBrowserRouter([
  {
    path: "/admin",
    element: (
      <AuthGuard>
        <AdminLayout />
      </AuthGuard>
    ),
    children: adminRoutes,
  },
  {
    path: "/client",
    element: (
      <AuthGuard>
        <ProjectGuard>
          <ClientLayout />
        </ProjectGuard>
      </AuthGuard>
    ),
    children: clientRoutes,
  },
  {
    path: "/commercial",
    element: (
      <AuthGuard>
        <ProjectGuard>
          <CommercialLayout />
        </ProjectGuard>
      </AuthGuard>
    ),
    children: commercialRoutes,
  },
]);
```

---

# Navigation

Chaque portail doit avoir son propre fichier `navigation.ts`.

Exemple :

```txt
portals/commercial/navigation.ts
```

```ts
export const commercialNavigation = [
  {
    label: "Dashboard",
    path: "/commercial/dashboard",
    permission: "commercial:dashboard:view",
  },
  {
    label: "Leads",
    path: "/commercial/leads",
    permission: "lead:view",
  },
  {
    label: "Devis",
    path: "/commercial/devis",
    permission: "quote:view",
  },
  {
    label: "Automatisations",
    path: "/commercial/automations",
    permission: "automation:view",
  },
];
```

Dans le layout ou la sidebar :

```ts
const visibleItems = commercialNavigation.filter((item) =>
  can(item.permission),
);
```

---

# Permissions

Les permissions doivent être préférées aux vérifications directes par rôle.

Mauvais exemple :

```tsx
if (user.role === "admin") {
  return <DeleteButton />;
}
```

Bon exemple :

```tsx
<Can permission="lead:delete">
  <DeleteButton />
</Can>
```

Cela permet d’avoir plus de flexibilité.

Exemple :

```txt
Un manager peut exporter les leads
Un autre manager ne peut pas
Un closer peut voir les devis mais pas les supprimer
Un setter peut créer un lead mais pas valider un devis
```

---

## Composant `Can`

```tsx
type CanProps = {
  permission: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
};

export function Can({ permission, children, fallback = null }: CanProps) {
  const can = useCan(permission);

  if (!can) {
    return fallback;
  }

  return children;
}
```

---

# Règles de développement

## 1. Ne pas appeler l’API directement dans les pages

Mauvais :

```tsx
useEffect(() => {
  getLeads(clientId, projectId).then(setLeads);
}, []);
```

Bon :

```tsx
const { data: leads, isLoading, error } = useLeads(clientId, projectId);
```

---

## 2. Les appels API bruts vont dans `*.api.ts`

Exemple :

```txt
entities/lead/api/lead.api.ts
```

---

## 3. Les hooks React Query vont dans `*.queries.ts`

Exemple :

```txt
entities/lead/api/lead.queries.ts
```

---

## 4. Les mutations vont dans `features/`

Exemple :

```txt
features/leads/create-lead/useCreateLead.ts
features/leads/update-lead-status/useUpdateLeadStatus.ts
features/leads/delete-lead/useDeleteLead.ts
```

---

## 5. Les query keys doivent contenir le contexte

Pour les données liées à un projet :

```txt
clientId
projectId
```

Exemple :

```ts
queryKeys.leads.list(clientId, projectId);
```

---

## 6. Les composants génériques vont dans `shared/ui`

Exemples :

```txt
Button
Modal
Input
Table
Loader
EmptyState
```

---

## 7. Les composants métier vont dans `entities/<entity>/ui`

Exemples :

```txt
entities/lead/ui/LeadStatusBadge.tsx
entities/quote/ui/QuoteStatusBadge.tsx
entities/project/ui/ProjectBadge.tsx
```

---

## 8. Les gros blocs propres à une page vont dans `widgets/`

Exemple :

```txt
portals/commercial/dashboard/widgets/CommercialStatsGrid.tsx
portals/client/dashboard/widgets/ClientRecentActivity.tsx
```

---

# Exemple complet : module Lead

```txt
entities/
  lead/
    api/
      lead.api.ts
      lead.queries.ts
    model/
      lead.types.ts
    ui/
      LeadStatusBadge.tsx
      LeadPriorityBadge.tsx
    lib/
      normalizeLead.ts

features/
  leads/
    create-lead/
      createLead.api.ts
      useCreateLead.ts
      CreateLeadModal.tsx

    update-lead-status/
      updateLeadStatus.api.ts
      useUpdateLeadStatus.ts
      UpdateLeadStatusButton.tsx

    delete-lead/
      deleteLead.api.ts
      useDeleteLead.ts
      DeleteLeadButton.tsx

portals/
  commercial/
    leads/
      LeadsPage.tsx
      LeadDetailsPage.tsx
      widgets/
        LeadTable.tsx
        LeadFilters.tsx
```

---

# Exemple de page propre

```tsx
import { useLeads } from "@/entities/lead/api/lead.queries";
import { useCurrentClient } from "@/entities/client/lib/useCurrentClient";
import { useCurrentProject } from "@/entities/project/lib/useCurrentProject";
import { Loader } from "@/shared/ui/Loader/Loader";
import { EmptyState } from "@/shared/ui/EmptyState/EmptyState";
import { LeadTable } from "./widgets/LeadTable";

export default function LeadsPage() {
  const { currentClient } = useCurrentClient();
  const { currentProject } = useCurrentProject();

  const {
    data: leads,
    isLoading,
    error,
  } = useLeads(currentClient?.id, currentProject?.id);

  if (isLoading) {
    return <Loader />;
  }

  if (error) {
    return <p>Erreur lors du chargement des leads.</p>;
  }

  if (!leads || leads.length === 0) {
    return <EmptyState title="Aucun lead trouvé" />;
  }

  return <LeadTable leads={leads} />;
}
```

---

# Exemple de mutation

```tsx
import { useDeleteLead } from "@/features/leads/delete-lead/useDeleteLead";

type DeleteLeadButtonProps = {
  clientId: string;
  projectId: string;
  leadId: string;
};

export function DeleteLeadButton({
  clientId,
  projectId,
  leadId,
}: DeleteLeadButtonProps) {
  const deleteLeadMutation = useDeleteLead(clientId, projectId);

  return (
    <button
      type="button"
      disabled={deleteLeadMutation.isPending}
      onClick={() => deleteLeadMutation.mutate(leadId)}
    >
      {deleteLeadMutation.isPending ? "Suppression..." : "Supprimer"}
    </button>
  );
}
```

---

# Gestion des erreurs API

Les erreurs API doivent être centralisées autant que possible dans :

```txt
shared/api/apiError.ts
```

Exemple :

```ts
export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}
```

Le client API peut ensuite lever cette erreur.

---

# Variables d’environnement

Les variables d’environnement doivent être centralisées dans :

```txt
src/app/config/env.ts
```

Exemple :

```ts
export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL,
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
};
```

Éviter de disperser `import.meta.env` dans tout le projet.

---

# Alias d’import

Utiliser l’alias `@` pour pointer vers `src`.

Exemple :

```ts
import { useLeads } from "@/entities/lead/api/lead.queries";
import { Button } from "@/shared/ui/Button/Button";
```

Configuration TypeScript :

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["src/*"]
    }
  }
}
```

Configuration Vite :

```ts
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

---

# Commandes utiles

Installer les dépendances :

```bash
npm install
```

Lancer le projet :

```bash
npm run dev
```

Vérifier TypeScript :

```bash
npm run typecheck
```

Lancer le build :

```bash
npm run build
```

Lancer le lint :

```bash
npm run lint
```

---

# Convention de nommage

## Fichiers React

```txt
PascalCase.tsx
```

Exemples :

```txt
LeadTable.tsx
CreateLeadModal.tsx
CommercialDashboardPage.tsx
```

## Hooks

```txt
useSomething.ts
```

Exemples :

```txt
useLeads.ts
useCreateLead.ts
useCurrentProject.ts
```

## API

```txt
entity.api.ts
entity.queries.ts
```

Exemples :

```txt
lead.api.ts
lead.queries.ts
quote.api.ts
quote.queries.ts
```

## Types

```txt
entity.types.ts
```

Exemples :

```txt
lead.types.ts
project.types.ts
client.types.ts
```

---

# Checklist avant de créer un nouveau fichier

Avant de créer un fichier, se demander :

## Est-ce une page complète ?

Mettre dans :

```txt
portals/<portal>/<page>/
```

## Est-ce une action utilisateur ?

Mettre dans :

```txt
features/<domain>/<action>/
```

## Est-ce un objet métier ?

Mettre dans :

```txt
entities/<entity>/
```

## Est-ce un composant générique ?

Mettre dans :

```txt
shared/ui/
```

## Est-ce une configuration globale ?

Mettre dans :

```txt
app/
```

---

# Exemple de décision

## Cas : bouton “Créer un lead”

```txt
features/leads/create-lead/CreateLeadButton.tsx
```

## Cas : badge de statut d’un lead

```txt
entities/lead/ui/LeadStatusBadge.tsx
```

## Cas : tableau générique réutilisable

```txt
shared/ui/Table/Table.tsx
```

## Cas : page liste des leads commerciaux

```txt
portals/commercial/leads/LeadsPage.tsx
```

## Cas : appel API pour récupérer les leads

```txt
entities/lead/api/lead.api.ts
```

## Cas : hook React Query pour récupérer les leads

```txt
entities/lead/api/lead.queries.ts
```

---

# Ce qu’il faut éviter

Éviter les dossiers fourre-tout :

```txt
components/
services/
helpers/
hooks/
```

Ils peuvent exister seulement si leur usage est très clair, mais dans cette architecture, on préfère :

```txt
shared/ui/
entities/<entity>/api/
entities/<entity>/ui/
features/<domain>/<action>/
```

Éviter aussi :

```txt
fetch directement dans les pages
supabase.from directement dans les pages
useEffect pour charger les données serveur
query keys écrites manuellement partout
vérifications user.role dispersées dans les composants
```

---

# Résumé de l’architecture

```txt
app/
  Configuration globale de l’application

layouts/
  Structures visuelles principales

portals/
  Pages par espace utilisateur

features/
  Actions utilisateur

entities/
  Objets métier

shared/
  Code générique réutilisable
```

---

# Résumé API

```txt
*.api.ts
  Appels API bruts

*.queries.ts
  Hooks React Query pour lire les données

features/*/useSomething.ts
  Mutations React Query pour create/update/delete

shared/api/queryKeys.ts
  Clés de cache centralisées

shared/api/apiClient.ts
  Client HTTP global
```

---

# Principe final

Une page doit rester simple.

Elle doit principalement :

```txt
récupérer le contexte courant
utiliser des hooks
gérer loading/error/empty
assembler des composants
```

Elle ne doit pas :

```txt
contenir de gros appels API
contenir toute la logique métier
contenir trop de conditions par rôle
contenir des composants réutilisables complexes directement dans le fichier
```

Cette architecture permet à l’application de rester claire même avec plusieurs clients, plusieurs projets, plusieurs rôles et plusieurs portails.
