import { Navigate } from "react-router-dom";
import { PermissionGuard } from "@/app/guards/PermissionGuard";
import { CommercialLayout } from "@/layouts/CommercialLayout/CommercialLayout";
import { ROLES } from "@/shared/constants/roles";
import AutomationsPage from "./automations/AutomationsPage";
import CommercialDashboardPage from "./dashboard/CommercialDashboardPage";
import DevisDetailsPage from "./devis/DevisDetailsPage";
import DevisPage from "./devis/DevisPage";
import LeadDetailsPage from "./leads/LeadDetailsPage";
import LeadsPage from "./leads/LeadsPage";

export const commercialRoutes = {
  path: "/commercial",
  element: (
    <PermissionGuard allowedRoles={[ROLES.commercial]}>
      <CommercialLayout />
    </PermissionGuard>
  ),
  children: [
    { index: true, element: <Navigate to="/commercial/dashboard" replace /> },
    { path: "dashboard", element: <CommercialDashboardPage /> },
    { path: "leads", element: <LeadsPage /> },
    { path: "leads/:leadId", element: <LeadDetailsPage /> },
    { path: "devis", element: <DevisPage /> },
    { path: "devis/:devisId", element: <DevisDetailsPage /> },
    { path: "automations", element: <AutomationsPage /> },
  ],
};
