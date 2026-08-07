import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { ProjectGuard } from "@/app/guards/ProjectGuard";
import { ClientLayout } from "@/layouts/ClientLayout/ClientLayout";
import { ROLES } from "@/shared/constants/roles";
import AutomationDetailPage from "./automations/AutomationDetailPage";
import AutomationsListPage from "./automations/AutomationsListPage";
import FollowUpPolicyPage from "./automations/FollowUpPolicyPage";
import CommerciauxPage from "./commerciaux/CommerciauxPage";
import ClientDashboardPage from "./dashboard/ClientDashboardPage";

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
    { path: "commerciaux", element: <CommerciauxPage /> },
    {
      element: <ProjectGuard />,
      children: [
        { path: "dashboard", element: <ClientDashboardPage /> },
        { path: "automations", element: <AutomationsListPage /> },
        { path: "automations/policy", element: <FollowUpPolicyPage /> },
        { path: "automations/:automationId", element: <AutomationDetailPage /> },
      ],
    },
  ],
};
