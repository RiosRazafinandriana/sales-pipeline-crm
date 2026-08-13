import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { ProjectGuard } from "@/app/guards/ProjectGuard";
import { lazyRouteElement } from "@/app/router/lazyRouteElement";
import { ClientLayout } from "@/layouts/ClientLayout/ClientLayout";
import { ROLES } from "@/shared/constants/roles";

export const clientRoutes = {
  path: "/client",
  element: (
    <PermissionGuard allowedRoles={[ROLES.client]}>
      <ClientLayout />
    </PermissionGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/client/dashboard" replace /> },
    // Page de compte : elle couvre tous les projets du client, elle ne dépend
    // donc pas du projet actif et reste accessible sans sélection.
    {
      path: "commerciaux",
      element: lazyRouteElement(() => import("./commerciaux/CommerciauxPage")),
    },
    // Les paramètres restent visibles sans projet actif afin que le client
    // puisse comprendre qu'il doit d'abord en sélectionner un.
    {
      path: "settings",
      element: lazyRouteElement(
        () => import("./settings/ClientSettingsPage"),
      ),
    },
    {
      element: <ProjectGuard />,
      children: [
        {
          path: "dashboard",
          element: lazyRouteElement(
            () => import("./dashboard/ClientDashboardPage"),
          ),
        },
        {
          path: "automations",
          element: lazyRouteElement(
            () => import("./automations/AutomationsListPage"),
          ),
        },
        {
          path: "automations/policy",
          element: lazyRouteElement(
            () => import("./automations/FollowUpPolicyPage"),
          ),
        },
        {
          path: "automations/:automationId",
          element: lazyRouteElement(
            () => import("./automations/AutomationDetailPage"),
          ),
        },
      ],
    },
  ],
};
