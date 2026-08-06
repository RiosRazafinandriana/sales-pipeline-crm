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
import ComposeMailPage from "./mail/ComposeMailPage";
import MailSettingsPage from "./settings/MailSettingsPage";
import MailTemplateSettingsRoute from "./settings/MailTemplateSettingsRoute";
import QuoteTemplateSettingsPage from "./settings/QuoteTemplateSettingsPage";
import AgendaPage from "./agenda/AgendaPage";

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
    { path: "agenda", element: <AgendaPage /> },
    { path: "automations", element: <AutomationsPage /> },
    { path: "mail/new", element: <ComposeMailPage /> },
    {
      path: "settings",
      element: <Navigate to="/commercial/settings/quotes" replace />,
    },
    { path: "settings/quotes", element: <QuoteTemplateSettingsPage /> },
    { path: "settings/mail", element: <MailSettingsPage /> },
    {
      path: "settings/mail-templates",
      element: <MailTemplateSettingsRoute />,
    },
  ],
};
